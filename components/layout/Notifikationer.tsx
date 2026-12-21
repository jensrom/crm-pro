"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { AlertTriangle, Archive, Bell, CalendarClock, CheckCheck, ClipboardCheck, FileText, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { markerLaest } from "@/app/actions/notifikationer";
import { beholdKundeAktiv, saetKundeInaktiv } from "@/app/actions/kunder";
import type { Notifikation, NotifType } from "@/lib/notifikationer";

const IKON: Record<NotifType, typeof Bell> = {
  kunde: Archive,
  fornyelse: RefreshCw,
  aktivitet: CalendarClock,
  tilbud: FileText,
  intern: ClipboardCheck,
};
const FARVE = { handling: "#3B7BFF", advarsel: "#E8A13A", info: "#8D8276" } as const;

function hvornaar(iso: string) {
  const d = new Date(iso);
  const dage = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(new Date().toDateString()).getTime()) / 864e5);
  if (dage === 0) return "i dag";
  if (dage === 1) return "i morgen";
  if (dage === -1) return "i går";
  if (dage > 1 && dage < 60) return `om ${dage} dage`;
  if (dage < -1 && dage > -60) return `${-dage} dage siden`;
  return d.toLocaleDateString("da-DK", { day: "numeric", month: "short" });
}

/**
 * Klokken med notifikationer. Tælleren viser ulæste. Åbner man panelet, står
 * de ulæste øverst; et klik på en notifikation åbner sagen og markerer den læst.
 * Kunder uden produkter kan admin sætte inaktive direkte herfra.
 */
export function Notifikationer({ liste, variant = "nordisk" }: { liste: Notifikation[]; variant?: "cove" | "nordisk" }) {
  const [aaben, setAaben] = useState(false);
  const [skjult, setSkjult] = useState<Set<string>>(new Set());
  const [lokaltLaest, setLokaltLaest] = useState<Set<string>>(new Set());
  const [, start] = useTransition();
  const rod = useRef<HTMLDivElement>(null);
  const sti = usePathname();

  const synlige = liste.filter((n) => !skjult.has(n.noegle)).map((n) => ({ ...n, laest: n.laest || lokaltLaest.has(n.noegle) }));
  const ulaeste = synlige.filter((n) => !n.laest);

  useEffect(() => setAaben(false), [sti]);
  useEffect(() => {
    if (!aaben) return;
    const ned = (e: PointerEvent) => {
      if (rod.current && !rod.current.contains(e.target as Node)) setAaben(false);
    };
    const tast = (e: KeyboardEvent) => e.key === "Escape" && setAaben(false);
    document.addEventListener("pointerdown", ned);
    document.addEventListener("keydown", tast);
    return () => {
      document.removeEventListener("pointerdown", ned);
      document.removeEventListener("keydown", tast);
    };
  }, [aaben]);

  const laes = (noegler: string[]) => {
    setLokaltLaest((s) => new Set([...s, ...noegler]));
    start(() => markerLaest(noegler));
  };
  const kunde = (n: Notifikation, valg: "inaktiv" | "aktiv") => {
    setSkjult((s) => new Set([...s, n.noegle]));
    start(async () => {
      await (valg === "inaktiv" ? saetKundeInaktiv(n.kundeId!) : beholdKundeAktiv(n.kundeId!));
      await markerLaest([n.noegle]);
    });
  };

  return (
    <div ref={rod} className="relative">
      <button
        type="button"
        onClick={() => setAaben((v) => !v)}
        aria-label={`Notifikationer${ulaeste.length ? ` (${ulaeste.length} ulæste)` : ""}`}
        aria-expanded={aaben}
        title="Notifikationer"
        className={cn(
          "relative grid place-items-center",
          variant === "cove" ? cn("cove-tb-knap", aaben && "aktiv") : "knap-glas h-9 w-9 rounded-lg",
        )}
      >
        <Bell className={variant === "cove" ? "h-[18px] w-[18px]" : "h-4 w-4"} />
        {ulaeste.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E5484D] text-white text-[10px] font-bold grid place-items-center tabular-nums ring-2 ring-[color:var(--background,transparent)]">
            {ulaeste.length > 99 ? "99+" : ulaeste.length}
          </span>
        )}
      </button>

      {aaben && (
        <div
          role="dialog"
          aria-label="Notifikationer"
          className={cn(
            "z-[80] bg-popover text-popover-foreground border border-border shadow-2xl overflow-hidden flex flex-col",
            "fixed inset-x-3 top-[calc(var(--topbar-height,56px)+env(safe-area-inset-top)+8px)] max-h-[75dvh] rounded-2xl",
            "sm:absolute sm:inset-x-auto sm:right-0 sm:top-[calc(100%+10px)] sm:w-[420px] sm:max-h-[70vh]",
            variant === "cove" && "sm:-right-24",
          )}
        >
          <div className="px-5 py-3.5 flex items-center gap-3 border-b border-border/60">
            <h2 className="text-[15px] font-semibold flex-1">Notifikationer</h2>
            {ulaeste.length > 0 && (
              <button type="button" onClick={() => laes(ulaeste.map((n) => n.noegle))} className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                <CheckCheck className="h-3.5 w-3.5" /> Markér alle som læst
              </button>
            )}
          </div>

          {synlige.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <CheckCheck className="h-6 w-6 mx-auto text-muted-foreground" />
              <p className="text-sm font-medium mt-2">Intet at tage stilling til</p>
              <p className="text-xs text-muted-foreground mt-0.5">Nye opgaver og frister dukker op her.</p>
            </div>
          ) : (
            <ul className="overflow-y-auto">
              {synlige.map((n) => {
                const Ikon = n.niveau === "advarsel" && n.type !== "kunde" ? AlertTriangle : IKON[n.type];
                return (
                  <li key={n.noegle} className={cn("border-b border-border/50 last:border-0", !n.laest && "bg-primary/[0.06]")}>
                    <div className="flex gap-3 px-5 py-3">
                      <span className="mt-0.5 h-8 w-8 rounded-xl grid place-items-center shrink-0" style={{ background: `${FARVE[n.niveau]}22`, color: FARVE[n.niveau] }}>
                        <Ikon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={n.href} onClick={() => !n.laest && laes([n.noegle])} className="block group">
                          <span className="flex items-start gap-2">
                            <span className={cn("text-sm leading-snug group-hover:underline", !n.laest && "font-semibold")}>{n.titel}</span>
                            {!n.laest && <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" aria-label="ulæst" />}
                          </span>
                          <span className="block text-xs text-muted-foreground mt-0.5">{n.tekst}</span>
                        </Link>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="text-[11px] text-muted-foreground">{hvornaar(n.dato)}</span>
                          {n.kundeId && (
                            <span className="ml-auto flex items-center gap-1.5">
                              <button type="button" onClick={() => kunde(n, "aktiv")} className="h-7 px-2.5 rounded-full text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                                Behold aktiv
                              </button>
                              <button type="button" onClick={() => kunde(n, "inaktiv")} className="knap-glas h-7 px-2.5 rounded-full text-xs font-medium">
                                Sæt inaktiv
                              </button>
                            </span>
                          )}
                          {!n.kundeId && !n.laest && (
                            <button type="button" onClick={() => laes([n.noegle])} className="ml-auto text-[11px] text-muted-foreground hover:text-foreground">
                              Markér som læst
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
