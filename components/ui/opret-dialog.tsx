"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { Plus, X } from "lucide-react";

/**
 * "+ Opret …"-knap øverst til højre på siden, der åbner formularen i en pop-op.
 *
 * - Knappen lægges ud for sidetitlen (#cove-side-handling), ellers hvor komponenten står (inline).
 * - Åbner også, når adressen har #<id> (fx toolbar-plusset → /opportunities#ny-opportunity)
 *   eller ?<id>=1, så gamle links og fejl-redirects lander i en åben formular.
 * - Lukkes med Esc, klik udenfor eller ×. Gemmes formularen, lukker den ved den nye side.
 */
export function OpretDialog({
  id,
  knap,
  titel,
  beskrivelse,
  bred = false,
  inline = false,
  aabenFraStart = false,
  children,
}: {
  id: string;
  knap: string;
  titel: string;
  beskrivelse?: React.ReactNode;
  bred?: boolean;
  inline?: boolean;
  aabenFraStart?: boolean;
  children: React.ReactNode;
}) {
  const sti = usePathname();
  const sp = useSearchParams();
  const [aaben, setAaben] = useState(aabenFraStart);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const forrigeFokus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!inline) setSlot(document.getElementById("cove-side-handling"));
  }, [inline, sti]);

  // Sendt formular: når serveren har tegnet siden igen (nye children), lukkes pop-op'en.
  // Står ?id=1 i den nye adresse (fejl), åbner effekten nedenfor den igen.
  const sendt = useRef(false);
  useEffect(() => {
    if (sendt.current) {
      sendt.current = false;
      setAaben(false);
    }
  }, [children]);

  // #id eller ?id=1 åbner
  useEffect(() => {
    const tjek = () => {
      if (window.location.hash === `#${id}`) setAaben(true);
    };
    tjek();
    window.addEventListener("hashchange", tjek);
    return () => window.removeEventListener("hashchange", tjek);
  }, [id]);
  useEffect(() => {
    if (sp.get(id) === "1") setAaben(true);
  }, [sp, id]);

  const luk = useCallback(() => {
    setAaben(false);
    if (window.location.hash === `#${id}`) history.replaceState(null, "", window.location.pathname + window.location.search);
    forrigeFokus.current?.focus?.();
  }, [id]);

  // Fokus ind i formularen, Esc lukker, siden bag ruller ikke
  useEffect(() => {
    if (!aaben) return;
    forrigeFokus.current = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus(), 30);
    const tast = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        luk();
      }
    };
    window.addEventListener("keydown", tast, true);
    const rul = document.getElementById("cove-midte-rul");
    const foer = rul?.style.overflow;
    if (rul) rul.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", tast, true);
      if (rul) rul.style.overflow = foer ?? "";
    };
  }, [aaben, luk]);

  const knapEl = (
    <button
      type="button"
      onClick={() => setAaben(true)}
      className="knap-glossy h-9 pl-3 pr-4 rounded-full text-sm font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
      aria-haspopup="dialog"
    >
      <Plus className="h-4 w-4" /> {knap}
    </button>
  );

  return (
    <>
      {slot ? createPortal(knapEl, slot) : <div className={inline ? "" : "flex justify-end"}>{knapEl}</div>}
      {aaben &&
        createPortal(
          <div className="cove-dialog-bag" onMouseDown={(e) => e.target === e.currentTarget && luk()}>
            <div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${id}-titel`}
              className={`cove-dialog opret-dialog ${bred ? "opret-dialog-bred" : ""}`}
              onSubmit={() => { sendt.current = true; }}
            >
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <h2 id={`${id}-titel`} className="text-lg font-semibold leading-tight">{titel}</h2>
                  {beskrivelse && <p className="text-xs text-muted-foreground mt-1 max-w-prose">{beskrivelse}</p>}
                </div>
                <button type="button" onClick={luk} className="cove-ikonknap h-8 w-8 shrink-0" aria-label="Luk">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {children}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
