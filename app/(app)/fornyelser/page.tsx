import Link from "next/link";
import { ArrowRight, RefreshCw } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { kraevBruger } from "@/lib/auth";
import { kroner, tal } from "@/lib/format";
import { dagTekst } from "@/lib/perioder";
import { AKTIVE_STATUS, PAAMINDELSE_DAGE, hentKommendeUdloeb, sagsstatus, varighedTekst } from "@/lib/fornyelser";
import { cn } from "@/lib/utils";
import { findInternStatus } from "@/lib/intern";

export const dynamic = "force-dynamic";

const VINDUER = [
  { key: "45", label: "1½ md.", dage: PAAMINDELSE_DAGE },
  { key: "90", label: "3 mdr.", dage: 90 },
  { key: "180", label: "6 mdr.", dage: 180 },
  { key: "365", label: "1 år", dage: 365 },
  { key: "alle", label: "Alle", dage: null },
] as const;

/**
 * Kommende udløb: hver SUB-nøgles aktuelle fornyelsessag, sorteret efter dato.
 * Når en fornyelse accepteres, flytter nøglen ned på sin nye dato.
 */
export default async function KommendeUdloeb({ searchParams }: { searchParams: Promise<{ vis?: string }> }) {
  await kraevBruger();
  const { vis } = await searchParams;
  const vindue = VINDUER.find((v) => v.key === vis) ?? VINDUER[VINDUER.length - 1];
  const alle = await hentKommendeUdloeb();
  const raekker = vindue.dage == null ? alle : alle.filter((r) => r.dageTil <= vindue.dage);

  const paamind = alle.filter((r) => AKTIVE_STATUS.includes(r.status) && !r.forlaengesIkke && r.dageTil <= PAAMINDELSE_DAGE);
  const vaerdi = paamind.reduce((s, r) => s + (r.aarspris ?? 0), 0);
  const sendt = paamind.filter((r) => r.status === "sendt").length;

  return (
    <div className="max-w-[1200px] flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Udløber inden for 1½ md." value={tal(paamind.length)} sub={`${sendt} med mail sendt`} />
        <StatCard label="Årsværdi på spil" value={kroner(vaerdi)} sub="de næste 1½ måned" highlight />
        <StatCard label="Aftaler i alt" value={tal(alle.length)} sub="med et kommende udløb" />
      </div>

      <Card>
        <CardHeader
          title="Kommende udløb"
          description="Én linje pr. SUB-nøgle med abonnementer. Pris er årsprisen med den aftalte pris pr. bruger. Åbn sagen for at sende mail og registrere kundens svar."
          action={
            <div className="flex rounded-lg border border-border overflow-hidden text-xs">
              {VINDUER.map((v) => (
                <Link key={v.key} href={`/fornyelser?vis=${v.key}`} className={v.key === vindue.key ? "px-2.5 py-1 bg-primary text-primary-foreground" : "px-2.5 py-1 hover:bg-secondary"}>
                  {v.label}
                </Link>
              ))}
            </div>
          }
        />
        <CardBody className="p-0">
          {raekker.length === 0 ? (
            <div className="px-5"><EmptyState title="Ingen aftaler udløber i perioden" icon={RefreshCw} /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="mobilkort w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
                    <th className="px-5 py-2.5 font-medium">Kunde</th>
                    <th className="px-3 py-2.5 font-medium">Produkt</th>
                    <th className="px-3 py-2.5 font-medium">Udløber</th>
                    <th className="px-3 py-2.5 font-medium text-right">Pris pr. år</th>
                    <th className="px-3 py-2.5 font-medium text-right">Varighed</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {raekker.map((r) => {
                    const s = sagsstatus(r.status);
                    const venter = AKTIVE_STATUS.includes(r.status) && !r.forlaengesIkke;
                    return (
                      <tr key={r.id} className={cn("hover:bg-secondary/60", venter && r.dageTil <= PAAMINDELSE_DAGE && "bg-warning/[0.04]")}>
                        <td className="px-5 py-2.5"><Link href={`/kunder/${r.kunde.id}`} className="font-medium hover:text-primary">{r.kunde.name}</Link></td>
                        <td className="px-3 py-2.5">
                          {r.produkt}
                          <div className="text-xs text-muted-foreground">{r.sub} · {r.licenser} {r.licenser === 1 ? "licens" : "licenser"}</div>
                        </td>
                        <td className="px-3 py-2.5 tabular">
                          <span className={cn(venter && r.dageTil < 0 ? "text-danger font-medium" : venter && r.dageTil <= PAAMINDELSE_DAGE ? "text-warning font-medium" : "")}>{dagTekst(r.udloeb)}</span>
                          <div className="text-xs text-muted-foreground">{r.dageTil < 0 ? `udløbet for ${-r.dageTil} dage siden` : r.dageTil === 0 ? "i dag" : `om ${r.dageTil} dage`}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular">{r.aarspris == null ? <span className="text-muted-foreground">mangler pris</span> : kroner(r.aarspris)}</td>
                        <td className="px-3 py-2.5 text-right tabular">{varighedTekst(r.termMdr)}</td>
                        <td className="px-3 py-2.5">
                          {r.forlaengesIkke ? <Badge variant="danger">Forlænges ikke</Badge> : <Badge variant={s.variant}>{s.label}</Badge>}
                          {r.hosIntern && (
                            <Link href={`/ordrer/${r.hosIntern.id}#intern`} className="block mt-1 text-xs text-muted-foreground hover:text-primary whitespace-nowrap">
                              {r.hosIntern.nr} · {findInternStatus(r.hosIntern.internStatus)?.label}
                            </Link>
                          )}
                        </td>
                        <td className="px-5 py-2 text-right">
                          <Link href={`/fornyelser/${r.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                            Åbn sag <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
