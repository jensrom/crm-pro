import { ProduktMaerke } from "@/lib/produktstil";
import { cn } from "@/lib/utils";
import type { KundeProdukt } from "@/lib/kundeprodukter";

/**
 * Kundens produkter som én kompakt linje ikoner — navn og antal licenser står i
 * tooltip. Gul ring = en licens under produktet mangler pris. Alt det detaljerede
 * ses på kunden under Produkter.
 */
export function ProduktChips({ produkter }: { produkter: KundeProdukt[] }) {
  if (produkter.length === 0) return <span className="text-muted-foreground">–</span>;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {produkter.map((p) => (
        <span
          key={p.navn}
          title={`${p.navn} · ${p.licenser} licenser\n${p.linjer.join("\n")}${p.udenPris ? "\n— mindst én licens uden pris" : ""}`}
          aria-label={`${p.navn}, ${p.licenser} licenser`}
          className={cn("inline-flex rounded-sm", p.udenPris && "ring-2 ring-warning/60")}
        >
          <ProduktMaerke icon={p.ikon} color={p.farve} size="sm" />
        </span>
      ))}
    </span>
  );
}
