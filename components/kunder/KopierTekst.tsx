"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Lille kopiér-knap til nøgler, numre og lignende. */
export function KopierTekst({ tekst, label = "Kopiér" }: { tekst: string; label?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(tekst);
          setOk(true);
          setTimeout(() => setOk(false), 1600);
        } catch {
          // Udklipsholderen kan være blokeret — teksten kan stadig markeres
        }
      }}
      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
    >
      {ok ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      {ok ? "Kopieret" : label}
    </button>
  );
}
