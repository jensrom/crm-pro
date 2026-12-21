"use client";

import { useRouter } from "next/navigation";

/**
 * Tabelrække hvor et klik hvor som helst åbner `href`. Links og knapper i
 * rækken (fx kunden eller PDF) beholder deres eget mål. Ctrl/⌘-klik og
 * midterklik åbner i en ny fane, og Enter virker fra tastaturet.
 */
export function KlikbarRaekke({ href, className, children, label }: { href: string; className?: string; children: React.ReactNode; label?: string }) {
  const router = useRouter();
  const egetMaal = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest("a, button, input, select, textarea, label");
  return (
    <tr
      className={`${className ?? ""} cursor-pointer`}
      tabIndex={0}
      aria-label={label}
      onClick={(e) => {
        if (egetMaal(e.target) || window.getSelection()?.toString()) return;
        if (e.metaKey || e.ctrlKey) window.open(href, "_blank");
        else router.push(href);
      }}
      onAuxClick={(e) => {
        if (e.button === 1 && !egetMaal(e.target)) window.open(href, "_blank");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) router.push(href);
      }}
    >
      {children}
    </tr>
  );
}
