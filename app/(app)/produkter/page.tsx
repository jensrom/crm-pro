import Link from "next/link";
import { Boxes, ChevronRight, Package, Settings2 } from "lucide-react";
import { Card, CardBody, CardHeader, EmptyState, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { hentSession } from "@/lib/auth";
import { kroner, tal } from "@/lib/format";
import { linjeAarsvaerdi } from "@/lib/pricing";
import { licensmodel, listepris } from "@/lib/katalog";
import { ProduktMaerke } from "@/lib/produktstil";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const BESKEDER: Record<string, string> = {
  flyttet: "Kunderne er flyttet til licensen.",
};

export default async function ProdukterSide({
  searchParams,
}: {
  searchParams: Promise<{ pakke?: string; besked?: string }>;
}) {
  const { pakke, besked } = await searchParams;

  const [produkter, familier, mig] = await Promise.all([
    db.product.findMany({
      include: {
        customerProducts: {
          select: {
            id: true, seats: true, activeSeats: true, unitPriceMonth: true, invoicePrice: true, agreementEnd: true, isActive: true,
            company: { select: { id: true, name: true } },
          },
        },
        _count: { select: { deals: true } },
      },
      orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }],
    }),
    db.productFamily.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    hentSession(),
  ]);

  // Licenserne grupperet under deres produkt, i katalogets rækkefølge.
  const grupper = [
    ...familier.map((f) => ({ id: f.id, navn: f.name, licenser: produkter.filter((p) => p.familyId === f.id) })),
    { id: "uden", navn: "Uden produkt", licenser: produkter.filter((p) => p.familyId == null) },
  ].filter((g) => g.licenser.length > 0);
  const ordnet = grupper.flatMap((g) => g.licenser);

  const valgt = ordnet.find((p) => p.id === pakke) ?? ordnet[0];

  const alleLinjer = produkter.flatMap((p) => p.customerProducts.map((l) => ({ ...l, produkt: p })));
  const samletLicenser = alleLinjer.reduce((s, l) => s + l.seats, 0);
  // Samme regel som på kunden og i fornyelser (lib/licensaftale.ts)
  const linjeVaerdi = (l: (typeof alleLinjer)[number]) => linjeAarsvaerdi({ ...l, product: l.produkt });
  const samletVaerdi = alleLinjer.reduce((s, l) => s + (linjeVaerdi(l) ?? 0), 0);
  const udenPris = alleLinjer.filter((l) => linjeVaerdi(l) == null).length;

  return (
    <div className="max-w-[1400px] flex flex-col gap-5">
      {besked && BESKEDER[besked] && (
        <Card className="border-info/40 bg-info/[0.05]">
          <CardBody className="text-sm">{BESKEDER[besked]}</CardBody>
        </Card>
      )}

      <div className="kpi-grid grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Aktive licenstyper" value={tal(produkter.filter((p) => p.isActive).length)} sub={`${tal(familier.length)} produkter`} />
        <StatCard label="Licenser i alt" value={tal(samletLicenser)} sub="på tværs af produkter" />
        <StatCard label="Årlig licensværdi" value={kroner(samletVaerdi)} sub="subscription, nuværende licenser" highlight />
        <StatCard label="Linjer uden pris" value={tal(udenPris)} sub={udenPris ? "tæller ikke med i værdien" : "alt er prissat"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[17rem_1fr] items-start">
        {/* Venstre: kataloget — kun navne. Alt om licensen ses, når man klikker. */}
        <div className="flex flex-col gap-4">
          <Card>
            <CardBody className="p-0 pb-1">
              {grupper.map((g) => (
                <div key={g.id}>
                  <div className="px-4 pt-3 pb-1 flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                    <Boxes className="h-3.5 w-3.5" /> {g.navn}
                  </div>
                  {g.licenser.map((p) => {
                    const aktiv = p.id === valgt?.id;
                    return (
                      <Link
                        key={p.id}
                        href={`/produkter?pakke=${p.id}`}
                        scroll={false}
                        aria-current={aktiv ? "true" : undefined}
                        className={cn(
                          "flex items-center gap-2.5 px-4 py-2 text-sm transition-colors border-l-2",
                          aktiv ? "bg-primary/[0.07] border-primary font-medium" : "border-transparent hover:bg-primary/[0.04]",
                          !p.isActive && "text-muted-foreground"
                        )}
                      >
                        <ProduktMaerke icon={p.icon} color={p.color} size="sm" />
                        <span className="truncate flex-1">{p.name}</span>
                        <ChevronRight className={cn("h-3.5 w-3.5 shrink-0", aktiv ? "text-primary" : "text-muted-foreground/40")} />
                      </Link>
                    );
                  })}
                </div>
              ))}
            </CardBody>
          </Card>

          {mig?.erSuperAdmin && (
            <Link
              href="/indstillinger/katalog"
              className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary/60"
            >
              <Settings2 className="h-4 w-4" /> Rediger katalog
            </Link>
          )}
        </div>

        {/* Højre: alt om den valgte licens, og hvilke kunder der har den. */}
        <div className="flex flex-col gap-5">
          {!valgt ? (
            <Card>
              <CardBody>
                <EmptyState
                  title="Ingen licenser endnu"
                  icon={Package}
                  description="Produkter og licenser oprettes af en superadministrator under Indstillinger → Katalog."
                />
              </CardBody>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader
                  title={<span className="flex items-center gap-2"><ProduktMaerke icon={valgt.icon} color={valgt.color} size="md" />{valgt.name}</span>}
                  description={
                    `${licensmodel(valgt.licenseModel).label} · ` +
                    (listepris(valgt) != null ? `${kroner(listepris(valgt))} ${licensmodel(valgt.licenseModel).enhed}` : "ingen pris") +
                    (valgt.sku ? ` · ${valgt.sku}` : "")
                  }
                  action={
                    mig?.erSuperAdmin ? (
                      <Link href={`/indstillinger/katalog?licens=${valgt.id}`}>
                        <Button size="sm" variant="secondary"><Settings2 className="h-3.5 w-3.5" /> Rediger i katalog</Button>
                      </Link>
                    ) : undefined
                  }
                />
                <CardBody className="flex flex-col gap-4">
                  {(() => {
                    const linjer = valgt.customerProducts.filter((l) => l.isActive);
                    const kunder = new Set(linjer.map((l) => l.company.id)).size;
                    const licenser = linjer.reduce((n, l) => n + l.seats, 0);
                    const aktive = linjer.reduce((n, l) => n + l.activeSeats, 0);
                    const vaerdi = linjer.reduce((n, l) => n + (linjeAarsvaerdi({ ...l, product: valgt }) ?? 0), 0);
                    const fakta: [string, string][] = [
                      ["Kunder", tal(kunder)],
                      ["Licenser", `${tal(aktive)} aktive af ${tal(licenser)}`],
                      ["Årsværdi", vaerdi > 0 ? kroner(vaerdi) : "–"],
                      ["Muligheder", tal(valgt._count.deals)],
                    ];
                    return (
                      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {fakta.map(([t, v]) => (
                          <div key={t} className="rounded-lg bg-secondary/50 px-3 py-2">
                            <dt className="text-[11px] uppercase tracking-wide text-muted-foreground">{t}</dt>
                            <dd className="text-sm font-medium tabular mt-0.5">{v}</dd>
                          </div>
                        ))}
                      </dl>
                    );
                  })()}
                  {(valgt.licenseModel !== "sub" || !valgt.isActive) && (
                    <div className="flex gap-2">
                      {valgt.licenseModel === "perpetual" && <Badge variant="warning">Perpetual</Badge>}
                      {valgt.licenseModel === "fee" && <Badge variant="info">Engangsydelse</Badge>}
                      {!valgt.isActive && <Badge variant="muted">Arkiveret</Badge>}
                    </div>
                  )}
                  {valgt.description && <p className="text-sm text-muted-foreground">{valgt.description}</p>}
                </CardBody>
              </Card>

              <Card>
                <CardHeader title="Kunder med licensen" />
                <CardBody className="p-0">
                  {valgt.customerProducts.filter((l) => l.isActive).length === 0 ? (
                    <div className="px-5"><EmptyState title="Ingen kunder har licensen" icon={Package} /></div>
                  ) : (
                    <ul className="divide-y divide-border">
                      {valgt.customerProducts
                        .filter((l) => l.isActive)
                        .sort((a, b) => a.company.name.localeCompare(b.company.name, "da-DK"))
                        .map((l) => (
                          <li key={l.id}>
                            <Link href={`/kunder/${l.company.id}?fane=produkter&linje=${l.id}`} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-primary/[0.04]">
                              <span className="flex-1 truncate">{l.company.name}</span>
                              <span className="text-xs text-muted-foreground tabular">{l.seats} {l.seats === 1 ? "licens" : "licenser"}</span>
                              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />
                            </Link>
                          </li>
                        ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
