import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, FileText, RotateCcw, TriangleAlert, XCircle } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BekraeftHandling } from "@/components/ui/bekraeft-handling";
import { Fornyelsesmail } from "@/components/fornyelser/Fornyelsesmail";
import { InternKort } from "@/components/ordrer/InternKort";
import { findInternStatus } from "@/lib/intern";
import { kraevBruger } from "@/lib/auth";
import { kanSkrive } from "@/lib/roller";
import { kroner } from "@/lib/format";
import { dokNr, subNr } from "@/lib/dokumenter";
import { dagTekst } from "@/lib/perioder";
import { linjenavn } from "@/lib/katalog";
import { faktureringspris, fornyelsesMaanedspris } from "@/lib/licensaftale";
import { klokken } from "@/lib/format";
import {
  AKTIVE_STATUS,
  FORLAENGELSER,
  PAAMINDELSE_DAGE,
  flet,
  forlaengelsesPeriode,
  hentFornyelsesmail,
  hentFornyelsessag,
  sagsstatus,
  varighedTekst,
} from "@/lib/fornyelser";
import { accepterFornyelse, afvisFornyelse, genaabnFornyelse } from "@/app/actions/fornyelser";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Fornyelsessagen: overblik, mail til kunden og kundens svar (1, 2 eller 3 år). */
export default async function Fornyelsessag({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ besked?: string; fejl?: string }>;
}) {
  const [{ id }, { besked, fejl }, mig] = await Promise.all([params, searchParams, kraevBruger()]);
  const skriv = kanSkrive(mig.ret.salg);
  const nu = new Date();
  const data = await hentFornyelsessag(id, nu);
  if (!data) notFound();
  const { sag, linjer, produkt, ordre, naeste, tidligere } = data;
  const status = sagsstatus(sag.status);
  const aktiv = AKTIVE_STATUS.includes(sag.status);
  const sub = subNr(sag.contract.subNumber);
  const dageTil = Math.round((sag.expiresAt.getTime() - nu.getTime()) / 86_400_000);
  // Samme priser som ordren får: faktureringsprisen pr. år (se lib/licensaftale.ts)
  const maanedssum = linjer.reduce((s, l) => s + (faktureringspris(l) ?? 0) / 12, 0);
  const manglerPris = linjer.some((l) => faktureringspris(l) == null);
  const licenser = linjer.reduce((n, l) => n + l.seats, 0);

  const skabelon = await hentFornyelsesmail();
  const v = {
    kunde: sag.company.name,
    produkt,
    sub,
    licenser,
    udloeb: sag.expiresAt,
    aarspris: data.aarspris == null ? "–" : kroner(data.aarspris),
    bruger: mig.name,
  };
  const kontakter = sag.company.contacts.map((k) => ({
    id: k.id,
    navn: `${k.firstName} ${k.lastName}`.trim(),
    fornavn: k.firstName,
    email: k.email,
    titel: k.title,
  }));

  return (
    <div className="max-w-[1100px] flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/fornyelser" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Kommende udløb
          </Link>
          <h1 className="mt-1 text-xl font-semibold">
            <Link href={`/kunder/${sag.company.id}`} className="hover:text-primary">{sag.company.name}</Link>
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{produkt}</span>
            <Badge variant="muted">{sub}</Badge>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-muted-foreground">Udløber</div>
          <div className={cn("text-lg font-semibold tabular", aktiv && dageTil < 0 ? "text-danger" : aktiv && dageTil <= PAAMINDELSE_DAGE ? "text-warning" : "")}>{dagTekst(sag.expiresAt)}</div>
          <div className="text-xs text-muted-foreground">{dageTil < 0 ? `udløbet for ${-dageTil} dage siden` : dageTil === 0 ? "i dag" : `om ${dageTil} dage`}</div>
        </div>
      </div>

      {besked === "accepteret" && (
        <Card className="border-success/40 bg-success/[0.06]">
          <CardBody className="text-sm">
            Fornyelsen er accepteret. Ordrebekræftelsen er udstedt og gemt i kundens filboks, ordren ligger hos intern salg, udløbet er flyttet, og næste sag ligger nu i Kommende udløb.
          </CardBody>
        </Card>
      )}
      {fejl && (
        <Card className="border-danger/40 bg-danger/[0.06]"><CardBody className="text-sm">{fejl.slice(0, 200)}</CardBody></Card>
      )}
      {data.forlaengesIkke && aktiv && (
        <Card className="border-danger/40 bg-danger/[0.06]">
          <CardBody className="text-sm flex gap-2">
            <TriangleAlert className="h-4 w-4 shrink-0 text-danger mt-0.5" />
            Licenserne er markeret &quot;Bliver ikke forlænget&quot; på kunden, så aftalen giver ingen påmindelse. Sagen kan stadig bruges, hvis kunden ombestemmer sig.
          </CardBody>
        </Card>
      )}
      {data.skaeveUdloeb && aktiv && (
        <Card className="border-warning/40 bg-warning/[0.06]">
          <CardBody className="text-sm flex gap-2">
            <TriangleAlert className="h-4 w-4 shrink-0 text-warning mt-0.5" />
            Licenserne på {sub} har forskellige udløb. Sagen følger det seneste ({dagTekst(sag.expiresAt)}), og en forlængelse sætter alle linjer på samme periode.
          </CardBody>
        </Card>
      )}

      {/* Aftalen */}
      <Card>
        <CardHeader title="Aftalen" description={`Nuværende aftaleperiode ${varighedTekst(data.termMdr)}. Pris pr. år er licensens faktureringspris: fast pris, ellers antal × pris pr. bruger/md. × 12.`} />
        <CardBody className="p-0">
          <div className="overflow-x-auto">
            <table className="mobilkort w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="px-5 py-2.5 font-medium">Licens</th>
                  <th className="px-3 py-2.5 font-medium text-right">Antal</th>
                  <th className="px-3 py-2.5 font-medium text-right">Pr. bruger/md.</th>
                  <th className="px-5 py-2.5 font-medium text-right">Pr. år</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {linjer.map((l) => {
                  const pris = fornyelsesMaanedspris(l);
                  return (
                    <tr key={l.id}>
                      <td className="px-5 py-2.5">{linjenavn(l.product)}{l.agreementType && <Badge variant="muted" className="ml-2">{l.agreementType}</Badge>}{l.invoicePrice != null ? <Badge variant="muted" className="ml-2">fast faktureringspris</Badge> : l.unitPriceMonth != null && <Badge variant="muted" className="ml-2">aftalt pris</Badge>}</td>
                      <td className="px-3 py-2.5 text-right tabular">{l.seats}</td>
                      <td className="px-3 py-2.5 text-right tabular">{pris == null ? "–" : kroner(pris)}</td>
                      <td className="px-5 py-2.5 text-right tabular">{faktureringspris(l) == null ? "–" : kroner(faktureringspris(l))}</td>
                    </tr>
                  );
                })}
                <tr className="font-medium">
                  <td className="px-5 py-2.5">I alt</td>
                  <td className="px-3 py-2.5 text-right tabular">{licenser}</td>
                  <td className="px-3 py-2.5" />
                  <td className="px-5 py-2.5 text-right tabular">{data.aarspris == null ? "–" : kroner(data.aarspris)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>

      {/* Mail til kunden */}
      {aktiv && (
        <Card>
          <CardHeader
            title="Mail til kunden"
            description={
              sag.mailSentAt
                ? `Sendt til ${sag.mailTo ?? "kunden"} ${dagTekst(sag.mailSentAt)} kl. ${klokken(sag.mailSentAt)}${sag.mailSentBy ? ` af ${sag.mailSentBy}` : ""}. Du kan sende igen.`
                : "Vælg modtager, ret teksten til, og åbn den som færdig mail. Sagen markeres som \"Mail sendt\". Skabelonen rettes under Indstillinger → Salg."
            }
          />
          <CardBody>
            <Fornyelsesmail
              sagId={sag.id}
              kontakter={kontakter}
              valgtId={sag.contactId}
              emne={flet(skabelon.emne, v)}
              tekst={flet(skabelon.tekst, v)}
              skrive={skriv}
            />
          </CardBody>
        </Card>
      )}

      {/* Kundens svar */}
      {aktiv && skriv && (
        <Card>
          <CardHeader title="Kunden har svaret" description="Vælg den periode kunden har accepteret. Ordrebekræftelsen udstedes og sendes til intern salg, udløb og aftaleperiode opdateres, og næste sag oprettes automatisk." />
          <CardBody className="flex flex-col gap-4">
            {manglerPris && (
              <p className="text-sm text-warning">En eller flere licenser mangler pris. Ordren udstedes uden beløb på de linjer — sæt prisen på kunden eller i kataloget først.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              {FORLAENGELSER.map((n) => {
                const p = forlaengelsesPeriode(sag.expiresAt, n);
                return (
                  <form key={n} action={accepterFornyelse.bind(null, sag.id, n)}>
                    <BekraeftHandling
                      titel={`Forlæng ${produkt} med ${n} år?`}
                      tekst={
                        <>
                          Periode {dagTekst(p.fra)} – {dagTekst(p.til)}. Der udstedes en ordrebekræftelse på {kroner(maanedssum * p.maaneder)} ekskl. moms til {sag.company.name}. Ordren sendes til intern salg, som bestiller hos leverandøren, og aftalen opdateres.
                        </>
                      }
                      jaTekst={`Ja, forlæng ${n} år`}
                      className="w-full text-left rounded-lg border border-border bg-card px-4 py-3 hover:border-primary/50 hover:bg-primary/[0.04] transition-colors"
                    >
                      <span className="flex items-center justify-between">
                        <span className="font-semibold">{n} år</span>
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      </span>
                      <span className="block mt-1 text-xs text-muted-foreground tabular">{dagTekst(p.fra)} – {dagTekst(p.til)}</span>
                      <span className="block mt-1.5 text-sm tabular">{kroner(maanedssum * p.maaneder)}</span>
                    </BekraeftHandling>
                  </form>
                );
              })}
            </div>
            <form action={afvisFornyelse.bind(null, sag.id)} className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <Input name="note" maxLength={500} placeholder="Evt. begrundelse, fx skifter system" className="h-9 flex-1 min-w-[220px]" />
              <BekraeftHandling titel="Markér fornyelsen som afvist?" tekst="Sagen forsvinder fra påmindelserne på dashboardet, men bliver stående i Kommende udløb. Den kan genåbnes." jaTekst="Ja, afvist" className="inline-flex items-center gap-1.5 h-9 px-3 text-sm rounded-lg border border-border hover:bg-secondary">
                <XCircle className="h-4 w-4 text-danger" /> Kunden takker nej
              </BekraeftHandling>
            </form>
          </CardBody>
        </Card>
      )}

      {/* Afgjort */}
      {sag.status === "accepteret" && (
        <Card className="border-success/40">
          <CardBody className="text-sm flex flex-wrap items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-success" />
            <span>
              Accepteret {sag.years} år{sag.decidedBy ? ` af ${sag.decidedBy}` : ""}{sag.decidedAt ? ` ${dagTekst(sag.decidedAt)}` : ""}.
            </span>
            {ordre && <Link href={`/ordrer/${ordre.id}`}><Button size="sm" variant="secondary"><FileText className="h-3.5 w-3.5" /> {dokNr(ordre)}</Button></Link>}
            {naeste && <Link href={`/fornyelser/${naeste.id}`}><Button size="sm" variant="secondary">Næste sag: {dagTekst(naeste.expiresAt)} <ArrowRight className="h-3.5 w-3.5" /></Button></Link>}
          </CardBody>
        </Card>
      )}
      {sag.status === "accepteret" && ordre && <InternKort o={ordre} kanSende={skriv} kanStyre={!!mig.ret.intern} />}
      {sag.status === "afvist" && (
        <Card className="border-danger/40">
          <CardBody className="text-sm flex flex-wrap items-center gap-3">
            <XCircle className="h-5 w-5 text-danger" />
            <span className="flex-1">Afvist{sag.decidedBy ? ` af ${sag.decidedBy}` : ""}{sag.decidedAt ? ` ${dagTekst(sag.decidedAt)}` : ""}{sag.note ? ` — ${sag.note}` : ""}.</span>
            {skriv && (
              <form action={genaabnFornyelse.bind(null, sag.id)}>
                <Button size="sm" variant="secondary" type="submit"><RotateCcw className="h-3.5 w-3.5" /> Genåbn</Button>
              </form>
            )}
          </CardBody>
        </Card>
      )}
      {sag.status === "lukket" && (
        <Card><CardBody className="text-sm text-muted-foreground">Sagen er lukket: {sag.note ?? "aftalen er ændret"}.</CardBody></Card>
      )}

      {tidligere.length > 0 && (
        <Card>
          <CardHeader title="Tidligere fornyelser" />
          <CardBody className="p-0">
            <ul className="divide-y divide-border text-sm">
              {tidligere.map((t) => (
                <li data-href={`/fornyelser/${t.id}`} key={t.id} className="px-5 py-2.5 flex items-center gap-3">
                  <CalendarClock className="h-4 w-4 text-muted-foreground" />
                  <Link href={`/fornyelser/${t.id}`} className="tabular hover:text-primary">{dagTekst(t.expiresAt)}</Link>
                  <Badge variant={sagsstatus(t.status).variant}>{sagsstatus(t.status).label}{t.years ? ` · ${t.years} år` : ""}</Badge>
                  {t.ordre && (
                    <Link href={`/ordrer/${t.ordre.id}#intern`} className="text-xs tabular text-muted-foreground hover:text-primary">{t.ordre.nr}</Link>
                  )}
                  {t.ordre?.internStatus && (() => {
                    const st = findInternStatus(t.ordre.internStatus);
                    return st ? <Badge variant={st.variant}>Intern: {st.label}</Badge> : null;
                  })()}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
