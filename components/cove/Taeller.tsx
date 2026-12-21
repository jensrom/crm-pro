"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Tæller et tal op fra 0, når det vises (ca. 0,8 s). Tager en færdigformateret
 * tekst som "177.034 kr.", "58 %" eller "1,59 mio. kr." og animerer det første
 * tal i den, med samme danske format. Respekterer "reduceret bevægelse".
 */
export function Taeller({ tekst, varighed = 800 }: { tekst: string; varighed?: number }) {
  const m = tekst.match(/-?\d{1,3}(?:\.\d{3})*(?:,\d+)?|-?\d+(?:,\d+)?/);
  const [vist, setVist] = useState(tekst);
  const koert = useRef(false);

  useEffect(() => {
    if (!m || koert.current) return;
    koert.current = true;
    const reduceret =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      document.documentElement.dataset.bevaegelse === "reduceret";
    if (reduceret) return;
    const raa = m[0];
    const decimaler = raa.includes(",") ? raa.split(",")[1].length : 0;
    const maal = Number(raa.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(maal) || maal === 0) return;
    const fmt = (n: number) => n.toLocaleString("da-DK", { minimumFractionDigits: decimaler, maximumFractionDigits: decimaler, useGrouping: raa.includes(".") || Math.abs(maal) >= 10_000 });
    const t0 = performance.now();
    let id = 0;
    const trin = (t: number) => {
      const x = Math.min(1, (t - t0) / varighed);
      const e = 1 - Math.pow(1 - x, 3);
      setVist(tekst.replace(raa, fmt(maal * e)));
      if (x < 1) id = requestAnimationFrame(trin);
    };
    id = requestAnimationFrame(trin);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tekst]);

  return <>{vist}</>;
}
