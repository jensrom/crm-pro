import Link from "next/link";
import { redirect } from "next/navigation";
import { kraevBruger } from "@/lib/auth";
import { kanLaese } from "@/lib/roller";
import { Info, TriangleAlert } from "lucide-react";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { HotWidget } from "@/components/dashboard/HotWidget";
import { PakkeDiagram, UdnyttelseDiagram } from "@/components/dashboard/Diagrammer";
import { hentKunderMedNoegletal } from "@/lib/analysis";
import { db } from "@/lib/db";
import { kroner, millioner, procent, tal } from "@/lib/format";
import { PRIORITET } from "@/lib/labels";
import { ProduktMaerke, findFarve } from "@/lib/produktstil";
import { ProduktChips } from "@/components/kunder/ProduktChips";
import { grupperProdukter } from "@/lib/kundeprodukter";
import { Leveringer } from "@/components/dashboard/Leveringer";
import { FornyelsesPaamindelser } from "@/components/dashboard/Fornyelser";
import { AKTIVE_STATUS, PAAMINDELSE_DAGE, hentKommendeUdloeb } from "@/lib/fornyelser";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ lev?: string; fra?: string; til?: string }> }) {
  const { lev, fra, til } = await searchParams;
  // Uden adgang til salg ryger man til kundelisten.
  const mig = await kraevBruger();
  if (!kanLaese(mig.ret.salg)) redirect("/kunder");
  const [{ kunder, indstillinger }, aabneSager, pakker, hotte, udloeb] = await Promise.all([
    hentKunderMedNoegletal(),
    db.deal.findMany({
      where: { stage: { notIn: ["vundet", "tabt"] } },
      include: { company: { select: { id: true, name: true } }, product: true },
      orderBy: { createdAt: "desc" },
    }),
    db.product.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    db.company.findMany({
      where: { isActive: true, isHot: true },
      orderBy: { hotSince: "desc" },
      select: { id: true, name: true, hotSince: true, hotSetBy: true },
    }),
    hentKommendeUdloeb(),
  ]);
  // Påmindelser: udløber inden for 1½ måned (eller er udløbet) og venter stadig på kunden
  const fornyelser = udloeb.filter((r) => AKTIVE_STATUS.includes(r.status) && !r.forlaengesIkke && r.dageTil <= PAAMINDELSE_DAGE);

  const seats = kunder.reduce((s, k) => s + k.n.seats, 0);
  const aktive = kunder.reduce((s, k) => s + k.n.aktive, 0);
  const fulde = kunder.filter((k) => k.n.fuld).length;
  const aarsvaerdi = kunder.reduce((s, k) => s + k.n.aarsvaerdi, 0);
  const udenPris = kunder.filter((k) => k.n.udenPris > 0).length;
  const overforbrug = kunder.filter((k) => k.n.ledige < 0);

  // Kun licenser kunderne har — engangsydelser er ikke licenser
  const pakkeData = pakker
    .filter((p) => p.licenseModel !== "fee")
    .map((p) => {
      const linjer = kunder.flatMap((k) => k.customerProducts.filter((l) => l.productId === p.id));
      return {
        navn: p.name,
        kunder: new Set(linjer.map((l) => l.companyId)).size,
        licenser: linjer.reduce((s, l) => s + l.seats, 0),
        prissat: (p.licenseModel === "perpetual" ? p.oneTimePrice : p.pricePerUserMonth) != null,
        farve: findFarve(p.color).bg,
      };
    })
    .filter((d) => d.licenser > 0);

  const baand = [
    { baand: "100 % og op", antal: kunder.filter((k) => k.n.fuld).length, fuld: true },
    { baand: "80–99 %", antal: kunder.filter((k) => !k.n.fuld && (k.n.udnyttelse ?? 0) >= 0.8).length, fuld: false },
    { baand: "60–79 %", antal: kunder.filter((k) => (k.n.udnyttelse ?? 0) >= 0.6 && (k.n.udnyttelse ?? 0) < 0.8).length, fuld: false },
    { baand: "Under 60 %", antal: kunder.filter((k) => (k.n.udnyttelse ?? 1) < 0.6).length, fuld: false },
  ];

  const sagsvaerdi = (d: (typeof aabneSager)[number]) =>
    d.value ?? (d.seatDelta && d.product?.pricePerUserMonth ? d.seatDelta * d.product.pricePerUserMonth * 12 : null);

  return (
    <div className="flex flex-col gap-6 max-w-[1400px]">
      <div className="kpi-grid grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Kunder" value={tal(kunder.length)} sub={`${kunder.filter((k) => k.country === "Danmark").length} danske · ${kunder.filter((k) => k.country === "Færøerne").length} færøske`} />
        <StatCard label="Licenser" value={tal(seats)} sub={`${tal(aktive)} i brug`} />
        <StatCard label="Udnyttelse" value={procent(seats ? aktive / seats : null, 1)} sub={`${fulde} kunder uden ledig licens`} />
        <StatCard
          label="Årlig licensværdi"
          value={kroner(aarsvaerdi)}
          sub={udenPris > 0 ? `${udenPris} kunder har licenser uden pris — ikke med i tallet` : "på nuværende licenser"}
          highlight
        />
        <StatCard label="Åbne sager" value={tal(aabneSager.length)} sub={`${tal(aabneSager.reduce((s, d) => s + (d.seatDelta ?? 0), 0))} licenser i spil`} />
      </div>

      <p className="text-xs text-muted-foreground max-w-3xl flex items-start gap-2">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        Budgettet regnes udelukkende på de licenser kunderne har i dag. Antal ansatte og omsætning står på
        hver kunde som baggrundsviden om virksomhedens størrelse og indgår hverken i pris eller scope.
      </p>

      <FornyelsesPaamindelser sager={fornyelser} />

      <HotWidget rows={hotte} />

      <Leveringer periode={lev} fra={fra} til={til} />

      {udenPris > 0 && (
        <Card className="border-warning/40 bg-warning/[0.05]">
          <CardBody className="flex items-start gap-3">
            <TriangleAlert className="h-4 w-4 text-warning mt-0.5 shrink-0" />
            <div className="text-sm">
              <p className="font-medium">{udenPris} kunder har licenser uden pris</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                Deres licenser tæller ikke med i licensværdien før de er sat på Small, Medium eller Large.{" "}
                <Link href="/produkter" className="text-primary hover:underline">Sæt priser under Produkter</Link>.
              </p>
            </div>
          </CardBody>
        </Card>
      )}

      {overforbrug.length > 0 && (
        <Card className="border-danger/40 bg-danger/[0.05]">
          <CardBody className="flex items-start gap-3">
            <TriangleAlert className="h-4 w-4 text-danger mt-0.5 shrink-0" />
            <div className="text-sm">
              <p className="font-medium">Flere aktive brugere end tildelte licenser</p>
              <p className="text-muted-foreground text-xs mt-0.5">
                {overforbrug.map((k, i) => (
                  <span key={k.id}>
                    {i > 0 && ", "}
                    <Link href={`/kunder/${k.id}`} className="text-primary hover:underline">{k.name}</Link>{" "}
                    ({k.n.aktive} på {k.n.seats})
                  </span>
                ))}
                . Bør afklares i portalen.
              </p>
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader title="Licenser pr. licenstype" description="Sådan fordeler kundernes licenser sig i dag." />
          <CardBody><PakkeDiagram data={pakkeData} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Udnyttelse af licenser" description="Aktive brugere mod tildelte licenser." />
          <CardBody><UdnyttelseDiagram data={baand} /></CardBody>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader
            title="Største kunder efter licenser"
            description="Ansatte og omsætning står med som kontekst — hvor stor en virksomhed du sidder med."
            action={<Link href="/kunder" className="text-xs font-medium text-primary hover:underline">Alle kunder</Link>}
          />
          <CardBody className="p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border bg-card">
                  <th className="px-5 py-2.5 font-medium">Kunde</th>
                  <th className="px-3 py-2.5 font-medium">Produkter</th>
                  <th className="px-3 py-2.5 font-medium text-right">Licenser</th>
                  <th className="px-3 py-2.5 font-medium text-right">Udnyt.</th>
                  <th className="px-3 py-2.5 font-medium text-right">Årsværdi</th>
                  <th className="px-3 py-2.5 font-medium text-right">Ansatte</th>
                  <th className="px-5 py-2.5 font-medium text-right">Omsætning</th>
                </tr>
              </thead>
              <tbody>
                {[...kunder].sort((a, b) => b.n.seats - a.n.seats).slice(0, 12).map((k) => (
                  <tr key={k.id} className="border-b border-border/60 last:border-0 even:bg-muted/45 hover:bg-primary/[0.05] transition-colors">
                    <td className="px-5 py-2.5 whitespace-nowrap">
                      <Link href={`/kunder/${k.id}`} className="font-medium hover:text-primary">{k.name}</Link>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <ProduktChips produkter={grupperProdukter(k.customerProducts)} />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular whitespace-nowrap">{k.n.aktive} / {k.n.seats}</td>
                    <td className={`px-3 py-2.5 text-right tabular ${k.n.fuld ? "text-danger font-semibold" : ""}`}>{procent(k.n.udnyttelse)}</td>
                    <td className="px-3 py-2.5 text-right tabular whitespace-nowrap">{k.n.aarsvaerdi > 0 ? kroner(k.n.aarsvaerdi) : "–"}</td>
                    <td className="px-3 py-2.5 text-right tabular text-muted-foreground">{tal(k.employees)}</td>
                    <td className="px-5 py-2.5 text-right tabular text-muted-foreground whitespace-nowrap">{millioner(k.revenueMdkk)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Åbne salgsmuligheder"
            description="Dine egne scopes."
            action={<Link href="/opportunities" className="text-xs font-medium text-primary hover:underline">Se alle</Link>}
          />
          <CardBody className="p-0">
            {aabneSager.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                Ingen åbne sager. Opret dem selv under <Link href="/opportunities" className="text-primary hover:underline">Opportunities</Link>.
              </p>
            ) : (
              <ul className="divide-y divide-border/60">
                {aabneSager.slice(0, 8).map((s) => (
                  <li key={s.id} className="px-5 py-2 flex items-center gap-3 text-sm even:bg-muted/45" title={s.title}>
                    <Link href={`/kunder/${s.company.id}?fane=salg`} className="truncate font-medium min-w-0 flex-1 hover:text-primary">
                      {s.company.name} <span className="font-normal text-xs text-muted-foreground">· {s.title}</span>
                    </Link>
                    <span className="text-xs tabular whitespace-nowrap">{sagsvaerdi(s) != null ? kroner(sagsvaerdi(s)) : "–"}</span>
                    <Badge variant="muted">{s.stage}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {indstillinger.dataSourceNote && (
        <p className="text-xs text-muted-foreground max-w-3xl">{indstillinger.dataSourceNote}</p>
      )}
    </div>
  );
}
