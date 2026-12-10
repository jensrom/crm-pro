"use client";

import { useRef, useTransition } from "react";
import { cn } from "@/lib/utils";

/**
 * Kompakt valgliste der gemmer med det samme, når værdien skiftes — til lister,
 * hvor en separat Gem-knap pr. række fylder for meget. Viser "Gemmer…" mens
 * serveren arbejder, så det er tydeligt at der skete noget.
 */
export function StadieValg({
  action,
  value,
  options,
  ariaLabel,
  className,
}: {
  action: (fd: FormData) => Promise<void>;
  value: string;
  options: readonly { key: string; label: string }[];
  ariaLabel: string;
  className?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [gemmer, start] = useTransition();
  return (
    <form ref={form} action={(fd) => start(() => action(fd))} className="inline-flex items-center gap-1.5">
      <select
        name="stage"
        defaultValue={value}
        aria-label={ariaLabel}
        disabled={gemmer}
        onChange={() => form.current?.requestSubmit()}
        className={cn(
          "h-7 rounded-md border border-border bg-card px-2 pr-7 text-xs font-medium cursor-pointer hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          className
        )}
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>{o.label}</option>
        ))}
      </select>
      {gemmer && <span className="text-[11px] text-muted-foreground">Gemmer…</span>}
    </form>
  );
}
