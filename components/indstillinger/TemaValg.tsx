"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { vaelgTema } from "@/app/actions/tema";
import { TEMAER, type CoveValg, type Tema } from "@/lib/tema";
import { gemValg } from "@/components/cove/CoveSkal";

/** Små forhåndsvisninger af de tre temaer, tegnet i ren CSS. */
const PRØVE: Record<Tema, { bag: string; panel: string; midte: string; tekst: string; knap: string }> = {
  cove: { bag: "linear-gradient(180deg,#CDBDA0,#9E8E76)", panel: "#3A332E", midte: "#4B423B", tekst: "#F5F1EC", knap: "#2E6BFF" },
  lys: { bag: "linear-gradient(180deg,#EEF2F6,#DCE4EC)", panel: "rgba(255,255,255,.85)", midte: "rgba(255,255,255,.7)", tekst: "#1F2A37", knap: "#3E7CB1" },
  moerk: { bag: "linear-gradient(180deg,#1C2128,#12161B)", panel: "#232A33", midte: "#2A323C", tekst: "#E6EBF0", knap: "#5B9BD5" },
};

/** Indstillinger → Udseende → "Dit udseende": tema for brugeren og Cove-valg for denne enhed. */
export function TemaValg({ tema, valg }: { tema: Tema; valg: CoveValg }) {
  const router = useRouter();
  const [aktiv, setAktiv] = useState<Tema>(tema);
  const [v, setV] = useState<CoveValg>(valg);
  const [venter, start] = useTransition();

  const skift = (t: Tema) => {
    setAktiv(t);
    start(() => vaelgTema(t));
  };
  const saet = (nyt: Partial<CoveValg>) => {
    const n = { ...v, ...nyt };
    setV(n);
    gemValg(n);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Tema">
        {TEMAER.map((t) => {
          const p = PRØVE[t.key];
          const on = aktiv === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={venter}
              onClick={() => skift(t.key)}
              className={cn(
                "text-left rounded-2xl p-2 transition-all border-2",
                on ? "border-primary" : "border-transparent hover:border-border",
              )}
            >
              <div className="relative h-28 rounded-xl overflow-hidden p-3 flex gap-1.5" style={{ background: p.bag }}>
                <div className="w-1/4 rounded-lg" style={{ background: p.panel }} />
                <div className="flex-1 rounded-lg p-2 flex flex-col gap-1.5" style={{ background: p.midte }}>
                  <div className="h-1.5 w-1/2 rounded-full opacity-80" style={{ background: p.tekst }} />
                  <div className="h-1.5 w-3/4 rounded-full opacity-40" style={{ background: p.tekst }} />
                  <div className="mt-auto h-3 w-10 rounded-full" style={{ background: p.knap }} />
                </div>
                {t.key === "cove" && <div className="w-1/5 rounded-lg" style={{ background: p.panel }} />}
                {on && (
                  <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-primary text-primary-foreground grid place-items-center">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
              <div className="px-1 pt-2">
                <div className="text-sm font-semibold">{t.label}</div>
                <div className="text-xs text-muted-foreground">{t.beskrivelse}</div>
              </div>
            </button>
          );
        })}
      </div>

      {aktiv === "cove" && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">Gælder kun denne computer. Findes også under <strong>Aa</strong> i værktøjslinjen.</p>
          <Raekke label="Bue" hjaelp="Hvor meget sidepanelerne buer ind mod dig">
            <Seg valgt={v.bue} onValg={(bue) => saet({ bue })} valg={[["flad", "Flad"], ["buet", "Buet"], ["dyb", "Dyb"]]} />
          </Raekke>
          <Raekke label="Bevægelse" hjaelp="Reduceret beholder fades, men fjerner glid og dybde">
            <Seg valgt={v.bevaegelse} onValg={(bevaegelse) => saet({ bevaegelse })} valg={[["fuld", "Fuld"], ["reduceret", "Reduceret"]]} />
          </Raekke>
          <Raekke label="Sidebjælke" hjaelp="Ikoner folder menuen ind til en smal kolonne">
            <Seg valgt={v.sidebjaelke} onValg={(sidebjaelke) => saet({ sidebjaelke })} valg={[["tekst", "Tekst"], ["ikoner", "Ikoner"]]} />
          </Raekke>
        </div>
      )}
    </div>
  );
}

function Raekke({ label, hjaelp, children }: { label: string; hjaelp: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-1">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">{hjaelp}</div>
      </div>
      {children}
    </div>
  );
}

function Seg<T extends string>({ valgt, onValg, valg }: { valgt: T; onValg: (v: T) => void; valg: [T, string][] }) {
  return (
    <div className="spor inline-flex p-1 rounded-full gap-1" role="radiogroup">
      {valg.map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={valgt === k}
          aria-selected={valgt === k}
          onClick={() => onValg(k)}
          className={cn("pille px-3.5 py-1.5 text-sm rounded-full", valgt === k ? "bg-card font-semibold shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
