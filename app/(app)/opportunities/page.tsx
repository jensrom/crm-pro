import { BekraeftSlet } from "@/components/ui/bekraeft-slet";
import { OpretDialog } from "@/components/ui/opret-dialog";
import { kanSkrive } from "@/lib/roller";
import { kraevBruger, kraevSkriv, kraevAdmin } from "@/lib/auth";
import Link from "next/link";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StadieValg } from "@/components/ui/stadie-valg";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { db } from "@/lib/db";
import { datoKort, kroner, tal } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { STADIER } from "@/lib/labels";
import { afsluttetDage, delPipeline } from "@/lib/pipeline";
import { cn } from "@/lib/utils";
import { flytStadie, opretSag, sletSag } from "@/app/actions/salg";

export const dynamic = "force-dynamic";

/** Hvor langt et stadie er fra lukning — højest øverst i listen. */
const NAERHED: Record<string, number> = { forhandling: 3, tilbud: 2, kvalificeret: 1 };
const STADIE_FARVE: Record<string, "info" | "warning" | "success" | "danger" | "muted" | "default"> = {
  kvalificeret: "muted",
  tilbud: "info",
  forhandling: "warning",
  vundet: "success",
  tabt: "danger",
};
/** Farve på stadievælgeren, så stadiet kan læses på afstand. */
const STADIE_KLASSE: Record<string, string> = {
  kvalificeret: "",
  tilbud: "bg-info/10 border-info/40 text-info",
  forhandling: "bg-warning/10 border-warning/40 text-warning",
  vundet: "bg-success/10 border-success/40 text-success",
  tabt: "bg-danger/10 border-danger/40 text-danger",
};
const AABNE = ["kvalificeret", "tilbud", "forhandling"];
/** Hvornår en vundet/tabt sag blev afsluttet. */
const afsluttetTid = (x: { closedAt: Date | null; stageChangedAt: Date | null; updatedAt: Date }) =>
  (x.closedAt ?? x.stageChangedAt ?? x.updatedAt).getTime();

export default async function OpportunitiesSide({ searchParams }: { searchParams: Promise<{ alle?: string; stadie?: string }> }) {
  const mig = await kraevBruger();
  const skriv = kanSkrive(mig.ret.salg);
  const { alle, stadie } = await searchParams;
  const visAlle = alle === "1";
  const [sager, kunder, produkter, indst] = await Promise.all([
    db.deal.findMany({
      include: { company: { select: { id: true, name: true } }, product: true },
      orderBy: { createdAt: "desc" },
    }),
    db.company.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.product.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.settings.findUnique({ where: { id: "singleton" }, select: { pipelineDoneDays: true } }),
  ]);
  const dage = afsluttetDage(indst?.pipelineDoneDays);
  const { ryddet } = delPipeline(sager, dage);
  const ryddetIds = new Set(ryddet.map((s) => s.id));
  const paaBoardet = visAlle ? sager : sager.filter((s) => !ryddetIds.has(s.id));


  /** Årsværdi: din egen indtastning slår beregningen fra pakkeprisen. */
  const vaerdi = (s: (typeof sager)[number]) =>
    s.value ?? (s.seatDelta && s.product?.pricePerUserMonth ? s.seatDelta * s.product.pricePerUserMonth * 12 : null);

  const leads = sager.filter((s) => s.stage === "ny");
  const aabne = sager.filter((s) => s.stage !== "ny" && s.stage !== "vundet" && s.stage !== "tabt");
  const KOLONNER = STADIER.filter((st) => st.key !== "ny");
  const licenserISpil = aabne.reduce((sum, s) => sum + (s.seatDelta ?? 0), 0);
  const vaegtet = aabne.reduce((sum, s) => sum + ((vaerdi(s) ?? 0) * s.probability) / 100, 0);
  const vundet = sager.filter((s) => s.stage === "vundet");

  return (
    <div className="max-w-[1500px] flex flex-col gap-5">
      <div className="kpi-grid grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Åbne opportunities" value={tal(aabne.length)} sub={<Link href="/leads" className="hover:text-primary">{tal(leads.length)} leads venter på kvalificering →</Link>} />
        <StatCard label="Licenser i spil" value={tal(licenserISpil)} sub="på åbne opportunities" />
        <StatCard label="Vægtet årsværdi" value={vaegtet > 0 ? kroner(vaegtet) : "–"} sub="sandsynlighed × årsværdi" highlight />
        <StatCard tone="success" label="Vundet" value={tal(vundet.length)} sub={`${tal(vundet.reduce((s, d) => s + (d.seatDelta ?? 0), 0))} licenser`} />
      </div>

      {(() => {
        // Lynfilter: åbne (standard), ét stadie, eller alle
        const filtre = [
          { key: "aabne", label: "Alle åbne", antal: aabne.length },
          ...KOLONNER.map((st) => ({ key: st.key as string, label: st.label as string, antal: paaBoardet.filter((x) => x.stage === st.key).length })),
        ];
        const valgt = filtre.some((f) => f.key === stadie) ? stadie! : "aabne";
        const nu = Date.now();
        const raekker = paaBoardet
          .filter((x) => (valgt === "aabne" ? AABNE.includes(x.stage) : x.stage === valgt))
          .sort((x, y) => {
            // Tættest på lukning øverst: stadie, så forventet lukkedato, så sandsynlighed
            const n = (NAERHED[y.stage] ?? 0) - (NAERHED[x.stage] ?? 0);
            if (n) return n;
            if (!AABNE.includes(x.stage)) return afsluttetTid(y) - afsluttetTid(x);
            const dx = x.expectedCloseDate?.getTime() ?? Infinity, dy = y.expectedCloseDate?.getTime() ?? Infinity;
            if (dx !== dy) return dx - dy;
            return y.probability - x.probability;
          });
        const qs = (k: string) => `/opportunities?stadie=${k}${visAlle ? "&alle=1" : ""}`;
        return (
          <Card>
            <CardBody className="p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-border">
                <div className="flex rounded-lg border border-border overflow-hidden text-xs">
                  {filtre.map((f) => (
                    <Link
                      key={f.key}
                      href={qs(f.key)}
                      scroll={false}
                      className={cn("px-3 py-1.5 whitespace-nowrap", f.key === valgt ? "bg-primary text-primary-foreground" : "hover:bg-secondary")}
                    >
                      {f.label} <span className={cn("tabular", f.key === valgt ? "opacity-80" : "text-muted-foreground")}>{f.antal}</span>
                    </Link>
                  ))}
                </div>
                {ryddet.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {visAlle
                      ? <Link href={`/opportunities?stadie=${valgt}`} className="text-primary hover:underline">Skjul ældre afsluttede</Link>
                      : <>Vundne og tabte vises i {dage} dage · <Link href={`/opportunities?stadie=${valgt}&alle=1`} className="text-primary hover:underline">vis {tal(ryddet.length)} ældre</Link></>}
                  </span>
                )}
              </div>
              {raekker.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Ingen opportunities i {filtre.find((f) => f.key === valgt)?.label.toLowerCase()}.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="mobilkort tbl-opp w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border bg-card">
                        <th className="px-5 py-2.5 font-medium">Kunde</th>
                        <th className="px-3 py-2.5 font-medium">Opportunity</th>
                        <th className="px-3 py-2.5 font-medium">Stadie</th>
                        <th className="px-3 py-2.5 font-medium text-right">Sandsynl.</th>
                        <th className="px-3 py-2.5 font-medium">Forv. luk</th>
                        <th className="px-3 py-2.5 font-medium text-right">Licenser</th>
                        <th className="px-3 py-2.5 font-medium text-right">Årsværdi</th>
                        <th className="px-3 py-2.5 font-medium">Af</th>
                        {skriv && <th className="pr-4 py-2.5"><span className="sr-only">Slet</span></th>}
                      </tr>
                    </thead>
                    <tbody>
                      {raekker.map((x) => {
                        const v = vaerdi(x);
                        const st = STADIER.find((y) => y.key === x.stage);
                        const overskredet = AABNE.includes(x.stage) && x.expectedCloseDate && x.expectedCloseDate.getTime() < nu;
                        return (
                          <tr data-href={`/kunder/${x.company.id}?fane=salg`} key={x.id} className={cn("border-b border-border/60 last:border-0 stribe hover:bg-primary/[0.05] transition-colors", x.stage === "vundet" && "!bg-success/[0.06]")}>
                            <td className="px-5 py-2.5 whitespace-nowrap max-w-[14rem] truncate">
                              <Link href={`/kunder/${x.company.id}?fane=salg`} className="font-medium hover:text-primary">{x.company.name}</Link>
                            </td>
                            <td className="px-3 py-2.5 max-w-[18rem] truncate" title={[x.title, x.product?.name, x.nextStep ? `Næste skridt: ${x.nextStep}` : null].filter(Boolean).join(" · ")}>
                              {x.title}{x.product && <span className="text-xs text-muted-foreground"> · {x.product.name}</span>}
                            </td>
                            <td className="px-3 py-1.5 whitespace-nowrap">
                              {skriv ? (
                                <StadieValg
                                  action={async (fd: FormData) => {
                                    "use server";
                                    const ny = fd.get("stage");
                                    if (typeof ny === "string" && ny && ny !== x.stage) await flytStadie(x.id, ny);
                                  }}
                                  value={x.stage}
                                  options={STADIER}
                                  ariaLabel={`Stadie for ${x.title}`}
                                  className={STADIE_KLASSE[x.stage]}
                                />
                              ) : (
                                <Badge variant={STADIE_FARVE[x.stage] ?? "muted"}>{st?.label ?? x.stage}</Badge>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular whitespace-nowrap">{x.probability} %</td>
                            <td className={cn("px-3 py-2.5 tabular whitespace-nowrap", overskredet ? "text-danger font-medium" : "text-muted-foreground")}>
                              {AABNE.includes(x.stage) ? (x.expectedCloseDate ? datoKort(x.expectedCloseDate) : "–") : datoKort(new Date(afsluttetTid(x)))}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular">{x.seatDelta ?? "–"}</td>
                            <td className="px-3 py-2.5 text-right tabular font-medium whitespace-nowrap">{v != null ? kroner(v) : "–"}</td>
                            <td className="px-3 py-2.5 text-muted-foreground">{x.updatedBy ?? "–"}</td>
                            {skriv && (
                              <td className="pr-4 py-1.5 text-right">
                                <form action={async () => { "use server"; await sletSag(x.id); }}>
                                  <BekraeftSlet hvad={`salgsmuligheden "${x.title}"`} className="p-1.5 rounded text-muted-foreground hover:text-danger" />
                                </form>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        );
      })()}

      {skriv && (
      <OpretDialog id="ny-opportunity" knap="Opret opportunity" titel="Ny opportunity" beskrivelse="Kvalificeret salgsmulighed. Ukvalificerede henvendelser oprettes som leads. Værdien beregnes fra pakke × licenser, hvis du ikke selv sætter den.">
          <form action={opretSag} className="grid sm:grid-cols-2 gap-4 items-end">
            <div className="sm:col-span-2">
              <Label htmlFor="pc">Kunde</Label>
              <Select id="pc" name="companyId" required>
                {kunder.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2"><Label htmlFor="pt">Titel</Label><Input id="pt" name="title" required placeholder="fx Opgradering til Medium" /></div>
            <div><Label htmlFor="pd">Licenser</Label><Input id="pd" name="seatDelta" type="number" min={0} /></div>
            <div>
              <Label htmlFor="ppak">Pakke</Label>
              <Select id="ppak" name="productId" defaultValue="">
                <option value="">Ingen</option>
                {produkter.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </Select>
            </div>
            <div><Label htmlFor="pv">Årsværdi (kr.)</Label><Input id="pv" name="value" inputMode="decimal" placeholder="valgfri" /></div>
            <div>
              <Label htmlFor="ps">Stadie</Label>
              <Select id="ps" name="stage" defaultValue="kvalificeret">
                {KOLONNER.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="pp">Sandsynlighed %</Label><Input id="pp" name="probability" type="number" min={0} max={100} placeholder="efter stadie" /></div>
            <div><Label htmlFor="pe">Forventet luk</Label><Input id="pe" name="expectedCloseDate" type="date" /></div>
            <div className="sm:col-span-2 "><Textarea name="notes" placeholder="Noter (valgfri)" className="min-h-[38px]" /></div>
            <div className="sm:col-span-2 flex justify-end"><Button type="submit">Opret opportunity</Button></div>
          </form>
        </OpretDialog>
      )}
    </div>
  );
}
