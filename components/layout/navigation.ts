/**
 * Menuen ét sted: sidebjælken på store skærme og bundmenuen + menuskuffen på
 * mobilen læser den samme liste, så de aldrig kommer ud af trit.
 */
import {
  LayoutDashboard,
  Building2,
  Users,
  KanbanSquare,
  Package,
  CalendarClock,
  Inbox,
  FileText,
  RefreshCw,
  ClipboardCheck,
  CalendarDays,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: React.ElementType;
  boern?: NavItem[];
  skilleFoer?: boolean;
  /** Andre sider der hører under punktet (fx Tilkøb under Licenser & tilkøb) */
  ogsaa?: string[];
};

/**
 * Fire grupper i den rækkefølge man arbejder:
 *   Min dag — det der skal ske i dag
 *   Kunder  — hvem vi arbejder med (Hot er et filter på Kunder med tæller)
 *   Salg    — fra lead til ordre og fornyelse
 *   Drift   — bestilling hos leverandører og kundernes licenser
 */
export const SEKTIONER: { sektion: string; punkter: NavItem[]; kraeverSalg: boolean }[] = [
  {
    sektion: "Min dag",
    kraeverSalg: true,
    punkter: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { label: "Kalender", href: "/kalender", icon: CalendarDays },
      { label: "Aktiviteter", href: "/aktiviteter", icon: CalendarClock },
    ],
  },
  {
    sektion: "Kunder",
    kraeverSalg: false,
    punkter: [
      { label: "Kunder", href: "/kunder", icon: Building2 },
      { label: "Kontakter", href: "/kontakter", icon: Users },
    ],
  },
  {
    sektion: "Salg",
    kraeverSalg: true,
    punkter: [
      { label: "Leads", href: "/leads", icon: Inbox },
      { label: "Opportunities", href: "/opportunities", icon: KanbanSquare },
      { label: "Tilbud & ordrer", href: "/ordrer", icon: FileText },
      { label: "Kommende udløb", href: "/fornyelser", icon: RefreshCw },
    ],
  },
  {
    sektion: "Drift",
    kraeverSalg: true,
    punkter: [
      { label: "Intern salg", href: "/intern", icon: ClipboardCheck },
      { label: "Licenser & tilkøb", href: "/produkter", icon: Package, ogsaa: ["/tilkoeb"] },
    ],
  },
];

/** Sektioner brugerens rolle giver adgang til. */
export function synligeSektioner(omraader: { salg: boolean }) {
  return SEKTIONER.filter((s) => !s.kraeverSalg || omraader.salg);
}

/** Underfanerne på Licenser & tilkøb */
export const LICENS_FANER = [
  { href: "/produkter", label: "Licenser" },
  { href: "/tilkoeb", label: "Tilkøb" },
];

/** Er punktet (eller en af dets "også"-sider) det aktive? */
export function erAktivPunkt(p: NavItem, sti: string, soegeparametre: URLSearchParams | { get(k: string): string | null }) {
  return [p.href, ...(p.ogsaa ?? [])].some((h) => erAktiv(h, sti, soegeparametre));
}

/** Er menupunktet det aktive? Punkter med ?query skal matche parametrene præcist. */
export function erAktiv(href: string, sti: string, soegeparametre: URLSearchParams | { get(k: string): string | null }) {
  const [hrefSti, hrefQuery] = href.split("?");
  if (hrefQuery) {
    if (sti !== hrefSti) return false;
    for (const [k, v] of new URLSearchParams(hrefQuery).entries()) {
      if (soegeparametre.get(k) !== v) return false;
    }
    return true;
  }
  return sti === hrefSti || sti.startsWith(hrefSti + "/");
}
