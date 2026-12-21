"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, LogOut, ShieldCheck } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { Opdatering } from "./Opdatering";
import { Notifikationer } from "./Notifikationer";
import type { Notifikation } from "@/lib/notifikationer";
import { logUd } from "@/app/actions/auth";
import { rolleNavn } from "@/lib/roller";

export const TITLER: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/kunder": "Kunder",
  "/kontakter": "Kontakter",
  "/leads": "Leads",
  "/opportunities": "Opportunities",
  "/ordrer": "Ordreliste",
  "/intern": "Klar til intern salg",
  "/fornyelser": "Kommende udløb",
  "/tilkoeb": "Tilkøb",
  "/produkter": "Produkter",
  "/aktiviteter": "Aktiviteter",
  "/kalender": "Kalender",
  "/indstillinger": "Indstillinger",
};

export type TopbarBruger = { initials: string; name: string; erAdmin: boolean; erSuperAdmin?: boolean; role?: string };

export function AppTopbar({ bruger, maerke, utenOpdatering = false, notifikationer }: { bruger: TopbarBruger; maerke?: { logo: string | null; tekst: string | null }; utenOpdatering?: boolean; notifikationer?: Notifikation[] }) {
  const sti = usePathname();
  const rod = "/" + (sti.split("/")[1] ?? "");
  const titel = TITLER[rod] ?? (rod === "/notater" ? "Kundenotater" : "CRM-Pro");

  return (
    <header
      className="glas-topbar sticky top-0 z-30 flex items-center gap-3 sm:gap-4 px-4 sm:px-5"
      style={{ height: "var(--topbar-height)", paddingTop: "env(safe-area-inset-top)", boxSizing: "content-box" }}
    >
      <Link href="/dashboard" className="lg:hidden shrink-0" aria-label="Til dashboard">
        {maerke?.logo ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img src={maerke.logo} alt="" className="h-7 w-7 object-contain bg-white/90 p-0.5" />
        ) : (
          <div className="knap-glossy h-8 w-8 rounded-md grid place-items-center text-[10px] font-bold">
            {(maerke?.tekst ?? "CP").slice(0, 3)}
          </div>
        )}
      </Link>
      <h1 className="text-[15px] lg:text-sm font-semibold truncate">{titel}</h1>

      <div className="ml-auto flex items-center gap-3">
        <span
          className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground"
          title={`${bruger.name} — ${rolleNavn(bruger.role ?? "")}`}
        >
          {bruger.erSuperAdmin ? <Crown className="h-3.5 w-3.5 text-primary" /> : bruger.erAdmin && <ShieldCheck className="h-3.5 w-3.5 text-primary" />}
          <span className="font-medium text-foreground tracking-wide">{bruger.initials}</span>
          <span className="hidden md:inline">{bruger.name}</span>
          <span className="hidden lg:inline text-[11px] px-1.5 py-0.5 border border-border bg-secondary">{rolleNavn(bruger.role ?? "")}</span>
        </span>
        {!utenOpdatering && <Opdatering />}
        {notifikationer && <Notifikationer liste={notifikationer} />}
        <span className="hidden lg:contents">
          <ThemeToggle />
        </span>
        <form action={logUd} className="hidden lg:block">
          <button
            type="submit"
            aria-label="Log ud"
            title="Log ud"
            className="knap-glas h-9 w-9 grid place-items-center rounded-lg"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </form>
      </div>
    </header>
  );
}
