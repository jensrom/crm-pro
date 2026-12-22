"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, FileText, KanbanSquare, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";

type Resultat = { type: string; titel: string; under: string; href: string };
const IKON: Record<string, React.ElementType> = { Kunde: Building2, Kontakt: User, Opportunity: KanbanSquare, Tilbud: FileText, Ordre: FileText };

/** Søgeoverlay fra adressefeltet: live-filtrering, piletaster, Enter åbner, Esc lukker. */
export function CoveSoeg({ luk, start = "" }: { luk: () => void; start?: string }) {
  const router = useRouter();
  const felt = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(start);
  const [res, setRes] = useState<Resultat[]>([]);
  const [valgt, setValgt] = useState(0);
  const [henter, setHenter] = useState(false);

  useEffect(() => felt.current?.focus(), []);

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes([]);
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setHenter(true);
      try {
        const r = await fetch(`/api/soeg?q=${encodeURIComponent(q)}`, { signal: ctl.signal });
        const j = await r.json();
        setRes(j.resultater ?? []);
        setValgt(0);
      } catch {
        /* afbrudt af nyt tastetryk */
      } finally {
        setHenter(false);
      }
    }, 160);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  function aabn(r: Resultat | undefined) {
    if (!r) return;
    luk();
    router.push(r.href);
  }

  return (
    <div className="cove-dialog-bag !items-start pt-[12vh]" onClick={luk}>
      <div className="cove-soeg" role="dialog" aria-modal="true" aria-label="Søg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 h-14 border-b border-white/10">
          <Search className="h-5 w-5 text-[color:var(--cove-tekst-3)] shrink-0" />
          <input
            ref={felt}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setValgt((v) => Math.min(v + 1, res.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setValgt((v) => Math.max(v - 1, 0)); }
              if (e.key === "Enter") aabn(res[valgt]);
            }}
            placeholder="Søg i kunder, kontakter, opportunities og ordrer"
            className="flex-1 bg-transparent outline-none text-base placeholder:text-[color:var(--cove-tekst-3)] placeholder:not-italic"
            aria-label="Søg"
          />
          <kbd className="cove-kbd">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {q.trim().length < 2 && <li className="px-3 py-6 text-center text-sm text-[color:var(--cove-tekst-3)]">Skriv mindst to tegn</li>}
          {q.trim().length >= 2 && !henter && res.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-[color:var(--cove-tekst-3)]">Intet fundet for “{q}”</li>
          )}
          {res.map((r, i) => {
            const Ikon = IKON[r.type] ?? FileText;
            return (
              <li key={r.href + i} role="option" aria-selected={i === valgt}>
                <button
                  className={cn("w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left", i === valgt ? "bg-white/[0.12]" : "hover:bg-white/[0.06]")}
                  onMouseEnter={() => setValgt(i)}
                  onClick={() => aabn(r)}
                >
                  <span className="cove-ikonfelt h-8 w-8 shrink-0"><Ikon className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.titel}</span>
                    {r.under && <span className="block truncate text-xs text-[color:var(--cove-tekst-3)]">{r.under}</span>}
                  </span>
                  <span className="text-[11px] text-[color:var(--cove-tekst-3)]">{r.type}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
