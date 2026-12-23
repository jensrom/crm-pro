import Link from "next/link";
import { redirect } from "next/navigation";
import { kraevBruger } from "@/lib/auth";
import { kanLaese } from "@/lib/roller";
import { Info, TriangleAlert } from "lucide-react";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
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
import { Pipeline } from "@/components/dashboard/Pipeline";
import { LodretteSoejler, VandretteSoejler } from "@/components/dashboard/Soejler";
import { COVE_FARVER } from "@/lib/cove";

const MDR = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

/** "Godmorgen" før 10, "Goddag" til 17, ellers "Godaften" — dansk tid, uanset serverens tidszone. */
function hilsen(nu: Date) {
  const t = Number(new Intl.DateTimeFormat("da-DK", { hour: "numeric", hour12: false, timeZone: "Europe/Copenhagen" }).format(nu));
  return t < 5 ? "Godaften" : t < 10 ? "Godmorgen" : t < 17 ? "Goddag" : "Godaften";
}

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ lev?: string; fra?: string; til?: string }> }) {
  const { lev, fra, til } = await searchParams;
  // Uden adgang til salg ryger man til kundelisten.
  const mig = await kraevBruger();
  if (!kanLaese(mig.ret.salg)) redirect("/kunder");
  const aarSiden = new Date(new Date().getFullYear(), new Date().getMonth() - 11, 1);
  const [{ kunder: alleKunder, indstillinger }, aabneSager, pakker, hotte, udloeb, vundne, forfaldne, tilbudVenter] = await Promise.all([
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
    db.deal.findMany({
      where: { stage: "vundet", closedAt: { gte: aarSiden } },
      select: { value: true, seatDelta: true, closedAt: true, product: { select: { pricePerUserMonth: true } } },
    }),
    db.activity.count({ where: { completedAt: null, dueDate: { lt: new Date(new Date().setHours(0, 0, 0, 0)) } } }),
    db.order.count({ where: { kind: "tilbud", status: "aaben" } }),
  ]);
  // Nøgletallene gælder kun aktive kunder
  const kunder = alleKunder.filter((k) => k.isActive);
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

  const sagsvaerdi = (d: { value: number | null; seatDelta: number | null; product: { pricePerUserMonth: number | null } | null }) =>
    d.value ?? (d.seatDelta && d.product?.pricePerUserMonth ? d.seatDelta * d.product.pricePerUserMonth * 12 : null);

  // Vundet årsværdi pr. måned, de seneste 12 måneder
  const nu = new Date();
  const maaneder = Array.from({ length: 12 }, (_, i) => new Date(nu.getFullYear(), nu.getMonth() - 11 + i, 1));
  const vundet = maaneder.map((m, i) => ({
    navn: MDR[m.getMonth()],
    vaerdi: vundne
      .filter((d) => d.closedAt && d.closedAt.getFullYear() === m.getFullYear() && d.closedAt.getMonth() === m.getMonth())
      .reduce((t, d) => t + (sagsvaerdi(d) ?? 0), 0),
    fremhaev: i === 11,
  }));
  const vundetIAar = vundet.reduce((t, m) => t + m.vaerdi, 0);

  // Åben pipeline fordelt på produkt
  const prProdukt = new Map<string, { vaerdi: number; antal: number }>();
  for (const d of aabneSager) {
    const navn = d.product?.name ?? "Uden produkt";
    const r = prProdukt.get(navn) ?? { vaerdi: 0, antal: 0 };
    prProdukt.set(navn, { vaerdi: r.vaerdi + (sagsvaerdi(d) ?? 0), antal: r.antal + 1 });
  }
  const pipelineProdukt = [...prProdukt.entries()]
    .map(([navn, r]) => ({ navn, ...r }))
    .sort((a, b) => b.vaerdi - a.vaerdi)
    .slice(0, 7)
    .map((r, i) => ({ ...r, farve: COVE_FARVER[i % COVE_FARVER.length] }));

  const fornavn = mig.name.split(" ")[0];
  const datoTekst = nu.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Copenhagen" });
  const status = [
    tilbudVenter > 0 && `${tilbudVenter} ${tilbudVenter === 1 ? "tilbud venter" : "tilbud venter"} på svar`,
    forfaldne > 0 && `${forfaldne} ${forfaldne === 1 ? "aktivitet er" : "aktiviteter er"} forfaldne`,
    fornyelser.length > 0 && `${fornyelser.length} ${fornyelser.length === 1 ? "aftale udløber" : "aftaler udløber"} snart`,
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-6 max-w-[1400px]">
      <header>
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight leading-tight">{hilsen(nu)}, {fornavn}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          <span className="first-letter:uppercase inline-block">{datoTekst}</span>
          {status.length > 0 ? <> · {status.join(" · ")}</> : " · Alt er på plads"}
        </p>
      </header>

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

      <Card>
        <CardHeader
          title="Pipeline"
          description="Åbne salgsmuligheder. Klik et stadie for kun at se det — tættest på lukning øverst."
          action={<Link href="/opportunities" className="text-xs font-medium text-primary hover:underline">Opportunities</Link>}
        />
        <CardBody>
          <Pipeline
            sager={aabneSager.map((d) => ({
              id: d.id,
              kunde: d.company.name,
              companyId: d.company.id,
              titel: d.title,
              stadie: d.stage,
              vaerdi: sagsvaerdi(d),
              luk: d.expectedCloseDate?.toISOString() ?? null,
              sandsynlighed: d.probability,
            }))}
          />
        </CardBody>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Vundet årsværdi" description={`Seneste 12 måneder · ${kroner(vundetIAar)} i alt`} />
          <CardBody><LodretteSoejler data={vundet} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Pipeline pr. produkt" description="Åben værdi fordelt på produkt" />
          <CardBody><VandretteSoejler data={pipelineProdukt} /></CardBody>
        </Card>
      </div>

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

      <div className="grid gap-5">
        <Card>
          <CardHeader
            title="Største kunder efter licenser"
            description="Ansatte og omsætning står med som kontekst — hvor stor en virksomhed du sidder med."
            action={<Link href="/kunder" className="text-xs font-medium text-primary hover:underline">Alle kunder</Link>}
          />
          <CardBody className="p-0 overflow-x-auto">
            <table className="tbl-dash w-full text-sm">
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
                  <tr data-href={`/kunder/${k.id}`} key={k.id} className="border-b border-border/60 last:border-0 stribe hover:bg-primary/[0.05] transition-colors">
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

      </div>

      {indstillinger.dataSourceNote && (
        <p className="text-xs text-muted-foreground max-w-3xl">{indstillinger.dataSourceNote}</p>
      )}
    </div>
  );
}
