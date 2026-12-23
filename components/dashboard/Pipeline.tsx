"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { kortBeloeb } from "@/lib/format";
import { Taeller } from "@/components/cove/Taeller";

export type PipelineSag = {
  id: string;
  kunde: string;
  companyId: string;
  titel: string;
  stadie: string;
  vaerdi: number | null;
  luk: string | null;
  sandsynlighed: number;
};

const STADIER = [
  { key: "ny", label: "Leads", farve: "#8D8276" },
  { key: "kvalificeret", label: "Kvalificeret", farve: "#2BB3C0" },
  { key: "tilbud", label: "Tilbud sendt", farve: "#8B7CF0" },
  { key: "forhandling", label: "Forhandling", farve: "#E8A13A" },
] as const;
const RANG: Record<string, number> = { forhandling: 0, tilbud: 1, kvalificeret: 2, ny: 3 };

/** Stadiefliser der filtrerer listen under dem. Et klik mere på samme flise viser alle igen. */
export function Pipeline({ sager }: { sager: PipelineSag[] }) {
  const [valgt, setValgt] = useState<string | null>(null);
  const liste = sager
    .filter((s) => !valgt || s.stadie === valgt)
    .sort((a, b) => (RANG[a.stadie] ?? 9) - (RANG[b.stadie] ?? 9) || (a.luk ?? "9").localeCompare(b.luk ?? "9") || b.sandsynlighed - a.sandsynlighed);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {STADIER.map((st) => {
          const i = sager.filter((s) => s.stadie === st.key);
          const sum = i.reduce((t, s) => t + (s.vaerdi ?? 0), 0);
          const on = valgt === st.key;
          return (
            <button
              key={st.key}
              type="button"
              aria-pressed={on}
              onClick={() => setValgt(on ? null : st.key)}
              className={cn(
                "text-left rounded-2xl px-4 py-3 transition-all bg-muted/40 hover:bg-muted/70 ring-1",
                on ? "ring-primary bg-primary/10" : "ring-transparent",
              )}
            >
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="h-2 w-2 rounded-full" style={{ background: st.farve }} />
                {st.label}
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums"><Taeller tekst={String(i.length)} /></div>
              <div className="text-xs text-muted-foreground tabular-nums">{sum > 0 ? kortBeloeb(sum) : "ingen værdi"}</div>
            </button>
          );
        })}
      </div>

      {liste.length === 0 ? (
        <p className="px-1 py-3 text-sm text-muted-foreground">Ingen åbne salgsmuligheder{valgt ? " i dette stadie" : ""}.</p>
      ) : (
        <ul className="rounded-xl overflow-hidden">
          {liste.slice(0, 8).map((s) => {
            const st = STADIER.find((x) => x.key === s.stadie);
            return (
              <li data-href={`/kunder/${s.companyId}?fane=salg`} key={s.id} className="border-b border-border/60 last:border-0 stribe hover:bg-primary/[0.05] transition-colors">
                <Link href={`/kunder/${s.companyId}?fane=salg`} className="px-3 py-2.5 flex items-center gap-3 text-sm whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ background: st?.farve }} title={st?.label} />
                  <span className="font-medium truncate">{s.kunde}</span>
                  <span className="text-xs text-muted-foreground truncate min-w-0 flex-1">{s.titel}</span>
                  <span className="text-xs text-muted-foreground tabular-nums hidden sm:inline">{s.luk ? new Date(s.luk).toLocaleDateString("da-DK", { day: "numeric", month: "short" }) : ""}</span>
                  <span className="text-xs tabular-nums w-24 text-right">{s.vaerdi ? kortBeloeb(s.vaerdi) : "–"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {liste.length > 8 && (
        <Link href="/opportunities" className="text-xs font-medium text-primary hover:underline px-1">Se alle {liste.length}</Link>
      )}
    </div>
  );
}
