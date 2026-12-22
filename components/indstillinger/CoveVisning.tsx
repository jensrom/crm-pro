"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { gemValg } from "@/components/cove/CoveSkal";
import type { CoveValg } from "@/lib/tema";
import { cn } from "@/lib/utils";

function Segment<T extends string>({ valgt, valg, onValg, label }: { valgt: T; valg: { key: T; label: string }[]; onValg: (k: T) => void; label: string }) {
  return (
    <div className="cove-segment" role="radiogroup" aria-label={label}>
      {valg.map((v) => (
        <button key={v.key} type="button" role="radio" aria-checked={valgt === v.key} className={cn(valgt === v.key && "on")} onClick={() => onValg(v.key)}>
          {v.label}
        </button>
      ))}
    </div>
  );
}

function Raekke({ label, hjaelp, children }: { label: string; hjaelp: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-border/60 last:border-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{hjaelp}</div>
      </div>
      {children}
    </div>
  );
}

/** Indstillinger → Udseende: Coves visningsvalg. Gemmes på denne enhed og slår igennem med det samme. */
export function CoveVisning({ start }: { start: CoveValg }) {
  const router = useRouter();
  const [valg, setValgRaa] = useState(start);
  const setValg = (nyt: Partial<CoveValg>) => {
    const n = { ...valg, ...nyt };
    setValgRaa(n);
    gemValg(n);
    router.refresh();
  };
  return (
    <div className="flex flex-col">
      <Raekke label="Bue" hjaelp="Hvor runde hjørnerne på vinduet og kortene er.">
        <Segment label="Bue" valgt={valg.bue} onValg={(bue) => setValg({ bue })} valg={[{ key: "flad", label: "Flad" }, { key: "buet", label: "Buet" }, { key: "dyb", label: "Dyb" }]} />
      </Raekke>
      <Raekke label="Bevægelse" hjaelp="Reduceret slår animationer og glidende overgange fra.">
        <Segment label="Bevægelse" valgt={valg.bevaegelse} onValg={(bevaegelse) => setValg({ bevaegelse })} valg={[{ key: "fuld", label: "Fuld" }, { key: "reduceret", label: "Reduceret" }]} />
      </Raekke>
      <Raekke label="Sidebjælke" hjaelp="Menuen med tekst eller kun ikoner.">
        <Segment label="Sidebjælke" valgt={valg.sidebjaelke} onValg={(sidebjaelke) => setValg({ sidebjaelke })} valg={[{ key: "tekst", label: "Tekst" }, { key: "ikoner", label: "Ikoner" }]} />
      </Raekke>
    </div>
  );
}
