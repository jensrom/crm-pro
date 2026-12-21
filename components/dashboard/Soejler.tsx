import { kortBeloeb } from "@/lib/format";

/**
 * Enkle søjler i ren CSS — ét tal pr. søjle, værdien står over søjlen.
 * Bruges til "Vundet årsværdi" (lodret, pr. måned) og "Pipeline pr. produkt" (vandret).
 */
export function LodretteSoejler({ data, farve = "#3B7BFF" }: { data: { navn: string; vaerdi: number; fremhaev?: boolean }[]; farve?: string }) {
  const maks = Math.max(1, ...data.map((d) => d.vaerdi));
  return (
    <div className="flex items-end gap-1.5 h-44 pt-5" role="img" aria-label={data.map((d) => `${d.navn}: ${kortBeloeb(d.vaerdi)}`).join(", ")}>
      {data.map((d) => (
        <div key={d.navn} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1">
          {d.vaerdi > 0 && <span className="text-[10px] text-muted-foreground tabular-nums whitespace-nowrap">{kortBeloeb(d.vaerdi).replace(" kr.", "")}</span>}
          <div
            className="soejle w-full max-w-9 rounded-t-md rounded-b-sm transition-[height] duration-700"
            style={{ height: `${Math.max(d.vaerdi > 0 ? 4 : 2, (d.vaerdi / maks) * 100)}%`, background: d.vaerdi > 0 ? farve : "hsl(var(--muted))", opacity: d.fremhaev || d.vaerdi === 0 ? 1 : 0.6 }}
          />
          <span className="text-[10px] text-muted-foreground">{d.navn}</span>
        </div>
      ))}
    </div>
  );
}

export function VandretteSoejler({ data }: { data: { navn: string; vaerdi: number; antal: number; farve: string }[] }) {
  const maks = Math.max(1, ...data.map((d) => d.vaerdi));
  if (data.length === 0) return <p className="text-sm text-muted-foreground">Ingen åbne salgsmuligheder med produkt.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {data.map((d) => (
        <li key={d.navn}>
          <div className="flex items-baseline justify-between gap-3 text-sm mb-1">
            <span className="truncate">{d.navn} <span className="text-xs text-muted-foreground">· {d.antal}</span></span>
            <span className="tabular-nums text-xs font-medium">{kortBeloeb(d.vaerdi)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-muted/60 overflow-hidden">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.max(2, (d.vaerdi / maks) * 100)}%`, background: d.farve }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
