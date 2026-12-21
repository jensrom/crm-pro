import { Card, CardBody } from "@/components/ui/card";
import { KundeListe, type Raekke } from "@/components/kunder/KundeListe";
import { grupperProdukter } from "@/lib/kundeprodukter";
import { hentKunderMedNoegletal } from "@/lib/analysis";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { kundeNr, sikrKundenumre } from "@/lib/kundenr";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Svag skifteknap: valgt er en let flade, ikke valgt er kun tekst. */
function VisKnap({ href, on, label, antal }: { href: string; on: boolean; label: string; antal: number }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn(
        "h-8 px-3.5 rounded-full text-sm inline-flex items-center gap-1.5 transition-colors",
        on ? "bg-muted/70 text-foreground font-medium" : "text-muted-foreground hover:text-foreground hover:bg-muted/40",
      )}
    >
      {label}
      <span className="text-xs tabular-nums opacity-60">{antal}</span>
    </Link>
  );
}

export default async function KunderSide({
  searchParams,
}: {
  searchParams: Promise<{ besked?: string; navn?: string; hot?: string; vis?: string }>;
}) {
  const { besked, navn, hot, vis } = await searchParams;
  const inaktive = vis === "inaktive";
  await sikrKundenumre();
  const { kunder: alle } = await hentKunderMedNoegletal();
  const antalAktive = alle.filter((k) => k.isActive).length;
  const kunder = alle.filter((k) => k.isActive !== inaktive);

  const raekker: Raekke[] = kunder.map((k) => {
    const linjer = k.customerProducts;
    const liste = grupperProdukter(linjer);
    return {
      id: k.id,
      name: k.name,
      nummer: kundeNr(k.customerNumber),
      afdeling: k.department,
      country: k.country,
      industry: k.industry,
      produkter: liste,
      harProdukter: linjer.length > 0,
      seats: k.n.seats,
      aktive: k.n.aktive,
      udnyttelse: k.n.udnyttelse,
      aarsvaerdi: k.n.aarsvaerdi,
      udenPris: liste.some((p) => p.udenPris),
      employees: k.employees,
      revenueMdkk: k.revenueMdkk,
      priority: k.priority,
      status: k.customerStatus,
      fuld: k.n.fuld,
      isHot: k.isHot,
      inaktivSiden: k.inactiveSince?.toISOString() ?? null,
    };
  });

  return (
    <div className="flex flex-col gap-5 max-w-[1500px]">
      {besked === "slettet" && (
        <Card className="border-success/40 bg-success/[0.06]">
          <CardBody className="text-sm">
            {navn ? `“${decodeURIComponent(navn)}” er slettet.` : "Kunden er slettet."}
          </CardBody>
        </Card>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 -mb-2">
        {/* Aktive er standard; inaktive er kunder uden aktive produkter, som en admin har flyttet */}
        <nav className="inline-flex items-center gap-1" aria-label="Vis kunder">
          <VisKnap href="/kunder" on={!inaktive} label="Aktive" antal={antalAktive} />
          <VisKnap href="/kunder?vis=inaktive" on={inaktive} label="Inaktive" antal={alle.length - antalAktive} />
        </nav>
        <Link href="/kunder/ny"><Button size="sm"><Plus className="h-3.5 w-3.5" /> Ny kunde</Button></Link>
      </div>
      <p className="text-sm text-muted-foreground max-w-3xl">
        {inaktive
          ? "Kunder uden aktive produkter eller kontrakter. En kunde flyttes selv tilbage til de aktive, når der oprettes en ordre, kontrakt eller et produkt på den."
          : "Alle aktive kunder fra Idus Online-portalen. Årsværdien regnes på de licenser de har i dag. Ansatte og omsætning står med som baggrundsviden om virksomhedens størrelse — de indgår ikke i tallene."}
      </p>
      <KundeListe key={inaktive ? "inaktive" : "aktive"} raekker={raekker} initialHotKun={hot === "1"} inaktive={inaktive} />
    </div>
  );
}
