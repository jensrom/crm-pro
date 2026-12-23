"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Gør alle linjer med `data-href` klikbare i hele appen: et klik hvor som helst
 * på linjen åbner det, linjen står for (ordren, tilbuddet, kunden …).
 * Links, knapper og felter på linjen beholder deres eget mål. Ctrl/⌘-klik og
 * midterklik åbner i en ny fane. Markeret tekst udløser ikke et klik.
 */
const EGET_MAAL = "a, button, input, select, textarea, label, summary, [role=dialog], [data-ingen-klik]";

export function KlikbareLinjer() {
  const router = useRouter();
  useEffect(() => {
    const find = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null;
      const linje = t?.closest<HTMLElement>("[data-href]");
      if (!linje) return null;
      const eget = t?.closest(EGET_MAAL);
      if (eget && linje.contains(eget)) return null;
      return linje.dataset.href || null;
    };
    const klik = (e: MouseEvent) => {
      if (e.button !== 0 || e.defaultPrevented) return;
      const href = find(e);
      if (!href || window.getSelection()?.toString()) return;
      if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
      else router.push(href);
    };
    const midter = (e: MouseEvent) => {
      if (e.button !== 1) return;
      const href = find(e);
      if (href) window.open(href, "_blank");
    };
    document.addEventListener("click", klik);
    document.addEventListener("auxclick", midter);
    return () => {
      document.removeEventListener("click", klik);
      document.removeEventListener("auxclick", midter);
    };
  }, [router]);
  return null;
}
