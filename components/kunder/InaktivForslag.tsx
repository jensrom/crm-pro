"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { Archive, Check, X } from "lucide-react";
import { beholdKundeAktiv, saetKundeInaktiv } from "@/app/actions/kunder";
import type { InaktivForslag } from "@/lib/inaktive";

const UDSAT = "crmpro-inaktiv-udsat";

/**
 * Spørger en admin, om kunder uden aktive produkter skal sættes inaktive.
 * "Spørg senere" skjuler den, til browseren lukkes — eller til der kommer en
 * ny kunde på listen.
 */
export function InaktivForslagDialog({ forslag }: { forslag: InaktivForslag[] }) {
  const noegle = forslag.map((f) => f.id).join(",");
  const [aaben, setAaben] = useState(false);
  const [besvaret, setBesvaret] = useState<Record<string, "inaktiv" | "aktiv">>({});
  const [venter, start] = useTransition();

  useEffect(() => {
    let udsat: string | null = null;
    try {
      udsat = sessionStorage.getItem(UDSAT);
    } catch {}
    // Spørg igen, hvis der er kommet kunder til siden "Spørg senere"
    const nye = forslag.some((f) => !(udsat ?? "").split(",").includes(f.id));
    setAaben(forslag.length > 0 && nye);
  }, [noegle, forslag]);

  if (!aaben) return null;

  const udsaet = () => {
    try {
      sessionStorage.setItem(UDSAT, noegle);
    } catch {}
    setAaben(false);
  };
  const svar = (id: string, valg: "inaktiv" | "aktiv") => {
    setBesvaret((b) => ({ ...b, [id]: valg }));
    start(() => (valg === "inaktiv" ? saetKundeInaktiv(id) : beholdKundeAktiv(id)));
  };
  const alleSvaret = forslag.every((f) => besvaret[f.id]);
  const alleInaktive = () => {
    const rest = forslag.filter((f) => !besvaret[f.id]);
    setBesvaret((b) => Object.fromEntries([...Object.entries(b), ...rest.map((f) => [f.id, "inaktiv"])]));
    start(async () => {
      for (const f of rest) await saetKundeInaktiv(f.id);
    });
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="inaktiv-titel">
      <div className="w-full max-w-lg rounded-2xl bg-popover text-popover-foreground border border-border shadow-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 flex items-start gap-3">
          <span className="h-10 w-10 rounded-xl bg-muted grid place-items-center shrink-0"><Archive className="h-5 w-5" /></span>
          <div>
            <h2 id="inaktiv-titel" className="text-base font-semibold">
              {forslag.length === 1 ? "1 kunde har ingen aktive produkter" : `${forslag.length} kunder har ingen aktive produkter`}
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Skal de flyttes til inaktive kunder? De kommer selv tilbage, hvis der oprettes en ordre, kontrakt eller et produkt på dem.
            </p>
          </div>
        </div>

        <ul className="max-h-[45vh] overflow-y-auto border-y border-border/60">
          {forslag.map((f) => {
            const b = besvaret[f.id];
            return (
              <li key={f.id} className="px-6 py-2.5 flex items-center gap-3 border-b border-border/50 last:border-0">
                <Link href={`/kunder/${f.id}`} onClick={udsaet} className="text-sm font-medium truncate flex-1 min-w-0 hover:text-primary">
                  {f.navn}
                  {f.afdeling && <span className="font-normal text-muted-foreground"> · {f.afdeling}</span>}
                </Link>
                {b ? (
                  <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                    <Check className="h-3.5 w-3.5" /> {b === "inaktiv" ? "Sat inaktiv" : "Beholdt aktiv"}
                  </span>
                ) : (
                  <>
                    <button type="button" onClick={() => svar(f.id, "aktiv")} className="h-8 px-3 rounded-full text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                      Behold aktiv
                    </button>
                    <button type="button" onClick={() => svar(f.id, "inaktiv")} className="knap-glas h-8 px-3 rounded-full text-xs font-medium">
                      Sæt inaktiv
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <div className="px-6 py-4 flex items-center gap-2">
          {alleSvaret ? (
            <button type="button" onClick={() => setAaben(false)} disabled={venter} className="knap-glossy h-9 px-4 rounded-full text-sm text-white ml-auto">
              {venter ? "Gemmer…" : "Luk"}
            </button>
          ) : (
            <>
              <button type="button" onClick={udsaet} className="h-9 px-3 rounded-full text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5">
                <X className="h-4 w-4" /> Spørg senere
              </button>
              {forslag.length > 1 && (
                <button type="button" onClick={alleInaktive} disabled={venter} className="knap-glossy h-9 px-4 rounded-full text-sm text-white ml-auto">
                  Sæt alle inaktive
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
