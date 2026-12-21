import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { db } from "@/lib/db";
import { kraevBruger } from "@/lib/auth";
import { kanSkrive } from "@/lib/roller";
import { dokNr, subNr } from "@/lib/dokumenter";
import { AKTIVE_STATUS } from "@/lib/fornyelser";
import { AKTIVITETSTYPER, label } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/**
 * Kalender: alt med en dato samlet ét sted.
 *   · aktiviteter (åbne og afsluttede) på forfaldsdagen
 *   · aftaler der udløber (åbne fornyelsessager) på udløbsdagen
 *   · tilbud der venter på accept, på den sidste gyldighedsdag
 * Alle poster er heldagsposter — aktiviteter har kun en dato, ikke et klokkeslæt.
 */

type Post = { id: string; dag: string; titel: string; under: string; href: string; slags: "aktivitet" | "udloeb" | "tilbud"; faerdig?: boolean; forfalden?: boolean };

const UGEDAGE = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];
const MAANEDER = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];

/** Lokal dato som "yyyy-mm-dd" — nøglen poster grupperes på. */
const noegle = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const midnat = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusDage = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** Mandagen i ugen (dansk uge starter mandag). */
const mandag = (d: Date) => plusDage(midnat(d), -((d.getDay() + 6) % 7));
function ugenr(d: Date) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const aarStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - aarStart.getTime()) / 864e5 + 1) / 7);
}
function laesDato(s: string | undefined) {
  const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export default async function KalenderSide({ searchParams }: { searchParams: Promise<{ d?: string; visning?: string }> }) {
  const mig = await kraevBruger();
  const sp = await searchParams;
  const maaned = sp.visning === "maaned";
  const fokus = laesDato(sp.d);
  const idag = midnat(new Date());

  // Perioden der vises: en uge (man–søn) eller de hele uger der dækker måneden
  const fra = maaned ? mandag(new Date(fokus.getFullYear(), fokus.getMonth(), 1)) : mandag(fokus);
  const til = maaned ? plusDage(mandag(new Date(fokus.getFullYear(), fokus.getMonth() + 1, 0)), 7) : plusDage(fra, 7);
  const dage = Array.from({ length: Math.round((til.getTime() - fra.getTime()) / 864e5) }, (_, i) => plusDage(fra, i));

  const [aktiviteter, sager, tilbud] = await Promise.all([
    db.activity.findMany({
      where: { dueDate: { gte: fra, lt: til } },
      select: { id: true, type: true, subject: true, dueDate: true, completedAt: true, company: { select: { name: true } } },
      orderBy: { dueDate: "asc" },
    }),
    db.renewalCase.findMany({
      where: { status: { in: AKTIVE_STATUS }, expiresAt: { gte: fra, lt: til } },
      select: { id: true, expiresAt: true, company: { select: { name: true } }, contract: { select: { subNumber: true } } },
    }),
    db.order.findMany({
      where: { kind: "tilbud", status: "aaben", validUntil: { gte: fra, lt: til } },
      select: { id: true, kind: true, number: true, validUntil: true, recipientName: true },
    }),
  ]);

  const poster: Post[] = [
    ...aktiviteter.map((a) => ({
      id: `a-${a.id}`,
      dag: noegle(a.dueDate!),
      titel: a.subject,
      under: [label(AKTIVITETSTYPER, a.type), a.company?.name].filter(Boolean).join(" · "),
      href: "/aktiviteter",
      slags: "aktivitet" as const,
      faerdig: !!a.completedAt,
      forfalden: !a.completedAt && midnat(a.dueDate!) < idag,
    })),
    ...sager.map((s) => ({
      id: `s-${s.id}`,
      dag: noegle(s.expiresAt),
      titel: `Udløber: ${s.company.name}`,
      under: subNr(s.contract.subNumber),
      href: `/fornyelser/${s.id}`,
      slags: "udloeb" as const,
    })),
    ...tilbud.map((t) => ({
      id: `t-${t.id}`,
      dag: noegle(t.validUntil!),
      titel: `Tilbud udløber: ${t.recipientName}`,
      under: dokNr(t),
      href: `/ordrer/${t.id}`,
      slags: "tilbud" as const,
    })),
  ];
  const pr = new Map<string, Post[]>();
  for (const p of poster) pr.set(p.dag, [...(pr.get(p.dag) ?? []), p]);

  const skridt = (n: number) => noegle(maaned ? new Date(fokus.getFullYear(), fokus.getMonth() + n, 1) : plusDage(fokus, 7 * n));
  const url = (d: string, m = maaned) => `/kalender?d=${d}${m ? "&visning=maaned" : ""}`;
  const titel = maaned
    ? `${MAANEDER[fokus.getMonth()]} ${fokus.getFullYear()}`
    : `Uge ${ugenr(fra)} · ${fra.getDate()}. ${MAANEDER[fra.getMonth()].slice(0, 3)} – ${plusDage(til, -1).getDate()}. ${MAANEDER[plusDage(til, -1).getMonth()].slice(0, 3)}`;
  const tomt = poster.length === 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Navigation */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight first-letter:uppercase mr-auto">{titel}</h1>
        <div className="spor inline-flex p-1 rounded-full gap-1">
          <Link href={url(noegle(fokus), false)} aria-selected={!maaned} className={cn("pille px-3.5 py-1.5 text-sm rounded-full", !maaned ? "bg-card font-semibold" : "text-muted-foreground hover:text-foreground")}>Uge</Link>
          <Link href={url(noegle(fokus), true)} aria-selected={maaned} className={cn("pille px-3.5 py-1.5 text-sm rounded-full", maaned ? "bg-card font-semibold" : "text-muted-foreground hover:text-foreground")}>Måned</Link>
        </div>
        <div className="inline-flex items-center gap-1">
          <Link href={url(skridt(-1))} className="knap-glas h-9 w-9 grid place-items-center rounded-full" aria-label="Forrige"><ChevronLeft className="h-4 w-4" /></Link>
          <Link href={url(noegle(idag))} className="knap-glas h-9 px-4 grid place-items-center rounded-full text-sm font-medium">I dag</Link>
          <Link href={url(skridt(1))} className="knap-glas h-9 w-9 grid place-items-center rounded-full" aria-label="Næste"><ChevronRight className="h-4 w-4" /></Link>
        </div>
        {kanSkrive(mig.ret.salg) && (
          <Link href="/aktiviteter#ny-aktivitet" className="knap-glossy h-9 px-4 inline-flex items-center gap-1.5 rounded-full text-sm text-white">
            <Plus className="h-4 w-4" /> Ny aktivitet
          </Link>
        )}
      </div>

      {/* Forklaring */}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <Forklaring slags="aktivitet" tekst="Aktivitet" />
        <Forklaring slags="udloeb" tekst="Aftale udløber" />
        <Forklaring slags="tilbud" tekst="Tilbud udløber" />
      </div>

      <Card className="overflow-hidden">
        <CardBody className="p-0">
          <div className={cn("grid-cols-7 border-b border-border/60", maaned ? "grid" : "hidden sm:grid")}>
            {UGEDAGE.map((u) => (
              <div key={u} className="px-3 py-2 text-[11px] uppercase tracking-wide text-muted-foreground font-medium">{u}</div>
            ))}
          </div>
          <div className={cn("grid", maaned ? "grid-cols-7" : "grid-cols-1 sm:grid-cols-7")}>
            {dage.map((d, i) => {
              const k = noegle(d);
              const er = { idag: k === noegle(idag), anden: maaned && d.getMonth() !== fokus.getMonth(), weekend: i % 7 >= 5 };
              const liste = pr.get(k) ?? [];
              const vis = maaned ? liste.slice(0, 3) : liste;
              return (
                <div
                  key={k}
                  className={cn(
                    "border-border/50 p-2 flex flex-col gap-1.5 min-w-0",
                    // Ugevisning på telefon: dagene under hinanden
                    maaned ? cn(i % 7 !== 6 && "border-r", i < dage.length - 7 && "border-b", "min-h-[64px] sm:min-h-[112px] p-1 sm:p-2") : cn("border-b last:border-b-0 sm:border-b-0", i % 7 !== 6 && "sm:border-r", "sm:min-h-[360px]"),
                    er.weekend && "bg-muted/30",
                    er.anden && "opacity-45",
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={cn("h-7 min-w-7 px-1.5 rounded-full grid place-items-center text-sm tabular-nums", er.idag ? "bg-[#2E6BFF] text-white font-semibold" : "text-foreground/80")}>
                      {d.getDate()}
                    </span>
                    {!maaned && <span className="text-xs text-muted-foreground"><span className="sm:hidden">{UGEDAGE[i % 7]} · </span>{MAANEDER[d.getMonth()].slice(0, 3)}</span>}
                    {maaned && liste.length > 0 && <span className="sm:hidden h-1.5 w-1.5 rounded-full bg-primary" aria-label={`${liste.length} poster`} />}
                  </div>
                  {vis.map((p) => (
                    <Link
                      key={p.id}
                      href={p.href}
                      title={`${p.titel} — ${p.under}`}
                      className={cn(maaned ? "hidden sm:block" : "block", "kal-post rounded-lg px-2 py-1.5 text-xs leading-snug border-l-[3px] transition-colors", FARVE[p.slags], p.faerdig && "opacity-50 line-through", p.forfalden && "ring-1 ring-danger/50")}
                    >
                      <span className="block font-medium truncate">{p.titel}</span>
                      {!maaned && <span className="block text-muted-foreground truncate">{p.under}</span>}
                    </Link>
                  ))}
                  {liste.length > vis.length && (
                    <Link href={url(k, false)} className="hidden sm:inline text-xs text-muted-foreground hover:text-foreground px-1">+{liste.length - vis.length} mere</Link>
                  )}
                </div>
              );
            })}
          </div>
        </CardBody>
      </Card>
      {tomt && <p className="text-sm text-muted-foreground">Intet i kalenderen i denne periode.</p>}
    </div>
  );
}

const FARVE: Record<Post["slags"], string> = {
  aktivitet: "bg-primary/10 border-primary hover:bg-primary/15",
  udloeb: "bg-warning/10 border-warning hover:bg-warning/20",
  tilbud: "bg-[rgb(139_124_240/0.14)] border-[#8B7CF0] hover:bg-[rgb(139_124_240/0.22)]",
};

const PRIK: Record<Post["slags"], string> = { aktivitet: "hsl(var(--primary))", udloeb: "rgb(var(--warning-rgb))", tilbud: "#8B7CF0" };

function Forklaring({ slags, tekst }: { slags: Post["slags"]; tekst: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: PRIK[slags] }} />
      {tekst}
    </span>
  );
}
