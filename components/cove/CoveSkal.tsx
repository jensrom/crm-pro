"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Copy,
  LayoutGrid,
  LifeBuoy,
  Lock,
  LogOut,
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
  Plus,
  RotateCw,
  Settings,
  Type,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { erAktiv, synligeSektioner, type NavItem } from "@/components/layout/navigation";
import { TITLER } from "@/components/layout/AppTopbar";
import { Opdatering } from "@/components/layout/Opdatering";
import { Notifikationer } from "@/components/layout/Notifikationer";
import type { Notifikation } from "@/lib/notifikationer";
import { COVE_KIKS, TEMAER, type CoveValg, type Tema } from "@/lib/tema";
import { vaelgTema } from "@/app/actions/tema";
import { logUd } from "@/app/actions/auth";
import { ToastProvider, useToast } from "@/components/cove/Toast";
import { CoveSoeg } from "@/components/cove/CoveSoeg";
import type { Sidebjaelke } from "@/lib/cove";

type Props = {
  brand: { markText: string | null; subtitle: string | null; logo: string | null };
  bruger: { initials: string; name: string };
  omraader: { salg: boolean };
  visIndstillinger: boolean;
  hotAntal: number;
  sidebjaelke: Sidebjaelke;
  valg: CoveValg;
  hoejre: React.ReactNode;
  notifikationer: Notifikation[];
  mobilTop: React.ReactNode;
  mobilNav: React.ReactNode;
  children: React.ReactNode;
};

/** Gemmer Cove-visningsvalgene i en cookie (kun denne enhed), så serveren tegner dem rigtigt næste gang. */
export function gemValg(v: CoveValg) {
  document.cookie = `${COVE_KIKS}=${encodeURIComponent(JSON.stringify(v))}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.dataset.bevaegelse = v.bevaegelse;
}

export function CoveSkal(props: Props) {
  return (
    <ToastProvider>
      <Opdatering skjult />
      <Skal {...props} />
    </ToastProvider>
  );
}

function Skal({ brand, bruger, omraader, visIndstillinger, hotAntal, sidebjaelke, valg: start, hoejre, notifikationer, mobilTop, mobilNav, children }: Props) {
  const router = useRouter();
  const sti = usePathname();
  const sp = useSearchParams();
  const toast = useToast();
  const [valg, setValgRaa] = useState<CoveValg>(start);
  // Sidetitel på oversigtssider; Dashboard og Kalender har deres egen overskrift, detaljesider deres egen header
  const dele = sti.split("/").filter(Boolean);
  const sidetitel = dele.length === 1 && dele[0] !== "dashboard" && dele[0] !== "kalender" ? (TITLER["/" + dele[0]] ?? null) : null;
  // Valg ændret andre steder (Indstillinger → Udseende) følger med ved næste servertegning
  const startNoegle = JSON.stringify(start);
  useEffect(() => setValgRaa(JSON.parse(startNoegle)), [startNoegle]);
  const [minimeret, setMinimeret] = useState(false);
  const [soeg, setSoeg] = useState(false);
  const [popover, setPopover] = useState<"aa" | "sider" | null>(null);
  const [support, setSupport] = useState(false);
  const [genindlaeser, setGenindlaeser] = useState(false);
  const [flyt, setFlyt] = useState({ x: 0, y: 0 });
  const traek = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [, startTema] = useTransition();

  const setValg = useCallback((nyt: Partial<CoveValg>) => {
    setValgRaa((v) => {
      const n = { ...v, ...nyt };
      gemValg(n);
      return n;
    });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.bevaegelse = valg.bevaegelse;
  }, [valg.bevaegelse]);

  // Genveje: ⌘K / Ctrl+K søger, Esc lukker det øverste lag
  useEffect(() => {
    const tast = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSoeg(true);
        setPopover(null);
      } else if (e.key === "Escape") {
        if (soeg) setSoeg(false);
        else if (popover) setPopover(null);
        else if (support) setSupport(false);
      }
    };
    window.addEventListener("keydown", tast);
    return () => window.removeEventListener("keydown", tast);
  }, [soeg, popover, support]);

  // Klik uden for en åben popover lukker den (knappen der åbnede den, styrer selv sit skift)
  useEffect(() => {
    if (!popover) return;
    const ned = (e: PointerEvent) => {
      const m = e.target as HTMLElement;
      if (!m.closest(".cove-popover") && !m.closest("[aria-expanded]")) setPopover(null);
    };
    document.addEventListener("pointerdown", ned);
    return () => document.removeEventListener("pointerdown", ned);
  }, [popover]);

  // Ny side: luk popovers og rul midterpanelet til toppen
  useEffect(() => {
    setPopover(null);
    document.getElementById("cove-midte-rul")?.scrollTo({ top: 0 });
  }, [sti]);

  const adresse = `crm-pro${sti === "/" ? "/dashboard" : sti}`;
  const ikoner = valg.sidebjaelke === "ikoner";
  const nav = synligeSektioner(omraader).flatMap((s) => s.punkter.flatMap((p) => [p, ...(p.boern ?? [])]));
  const badge = (href: string) =>
    href === "/kunder?hot=1" ? hotAntal : href === "/aktiviteter" ? sidebjaelke.forfaldne : href === "/intern" ? sidebjaelke.intern : 0;

  function genindlaes() {
    setGenindlaeser(true);
    router.refresh();
    setTimeout(() => setGenindlaeser(false), 700);
  }
  async function kopierLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Link til siden er kopieret");
    } catch {
      toast("Linket kunne ikke kopieres");
    }
  }

  return (
    <div
      className="cove-scene"
      data-bue={valg.bue}
      data-sidebjaelke={valg.sidebjaelke}
      data-fokus={valg.fokus ? "ja" : "nej"}
      data-minimeret={minimeret ? "ja" : "nej"}
    >
      <div className="cove-stue" aria-hidden />

      {/* Mobil og tablet: almindelig topbar og bundmenu */}
      <div className="lg:hidden">{mobilTop}</div>

      <div className="cove-gruppe" style={{ transform: `translate(${flyt.x}px, ${flyt.y}px)` }}>
        {/* Toolbar-pillen over vinduet */}
        <div className="cove-toolbar" role="toolbar" aria-label="Vindue">
          <button className={cn("cove-tb-knap cove-tb-pille", ikoner && "aktiv")} aria-label={ikoner ? "Vis sidebjælke med tekst" : "Fold sidebjælken ind"} title="Sidebjælke" onClick={() => setValg({ sidebjaelke: ikoner ? "tekst" : "ikoner", fokus: false })}>
            <PanelLeft className="h-[18px] w-[18px]" />
          </button>
          <button className="cove-tb-knap" aria-label="Tilbage" title="Tilbage" onClick={() => router.back()}><ArrowLeft className="h-[18px] w-[18px]" /></button>
          <button className="cove-tb-knap" aria-label="Frem" title="Frem" onClick={() => router.forward()}><ArrowRight className="h-[18px] w-[18px]" /></button>
          <div className="relative">
            <button className={cn("cove-tb-knap text-[15px] font-semibold", popover === "aa" && "aktiv")} aria-label="Visningsvalg" aria-expanded={popover === "aa"} onClick={() => setPopover(popover === "aa" ? null : "aa")}>
              <Type className="h-[18px] w-[18px] sm:hidden" /><span className="hidden sm:inline">Aa</span>
            </button>
            {popover === "aa" && (
              <VisningsValg
                valg={valg}
                setValg={setValg}
                onTema={(t) => startTema(() => vaelgTema(t))}
                luk={() => setPopover(null)}
              />
            )}
          </div>
          <button className="cove-adresse" onClick={() => { setSoeg(true); setPopover(null); }} aria-label="Søg i kunder, kontakter, salg og ordrer (Ctrl+K)">
            <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
            <span className="truncate">{adresse}</span>
          </button>
          <button className="cove-tb-knap" aria-label="Genindlæs" title="Genindlæs" onClick={genindlaes}>
            <RotateCw className={cn("h-[18px] w-[18px]", genindlaeser && "animate-spin")} />
          </button>
          <button className="cove-tb-knap" aria-label="Kopiér link" title="Kopiér link" onClick={kopierLink}><Copy className="h-[18px] w-[18px]" /></button>
          <Notifikationer liste={notifikationer} variant="cove" />
          {omraader.salg && (
            <Link href="/opportunities#ny-opportunity" className="cove-tb-knap" aria-label="Ny opportunity" title="Ny opportunity"><Plus className="h-[18px] w-[18px]" /></Link>
          )}
          <div className="relative">
            <button className={cn("cove-tb-knap", popover === "sider" && "aktiv")} aria-label="Alle sider" aria-expanded={popover === "sider"} onClick={() => setPopover(popover === "sider" ? null : "sider")}>
              <LayoutGrid className="h-[18px] w-[18px]" />
            </button>
            {popover === "sider" && <AlleSider nav={nav} visIndstillinger={visIndstillinger} />}
          </div>
        </div>

        {/* Vinduet: sidebjælke · midte · højre kolonne */}
        <div className="cove-vindue">
          <aside className="cove-panel cove-sidebjaelke" aria-label="Hovedmenu">
            <Link href="/dashboard" className="cove-firma" title={`CRM-Pro · ${brand.subtitle ?? "Idus Online · DK & FO"}`}>
              {brand.logo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={brand.logo} alt="" className="h-10 w-10 rounded-full object-contain bg-white/90 p-1 shrink-0" />
              ) : (
                <span className="cove-avatar h-10 w-10 text-sm shrink-0" style={{ background: "#E5484D" }}>{(brand.markText ?? "CP").slice(0, 2)}</span>
              )}
              <span className="cove-skjul-ikon min-w-0 flex-1">
                <span className="block text-[15px] font-bold leading-tight truncate">CRM-Pro</span>
                <span className="block text-xs text-[color:var(--cove-tekst-3)] truncate">{brand.subtitle ?? "Idus Online · DK & FO"}</span>
              </span>
              <ChevronDown className="cove-skjul-ikon h-4 w-4 text-[color:var(--cove-tekst-3)] shrink-0" />
            </Link>

            <nav className="cove-nav">
              {nav.map((p) => (
                <NavRaekke key={p.href} p={p} on={erAktiv(p.href, sti, sp) && !(p.boern ?? []).some((b) => erAktiv(b.href, sti, sp))} antal={badge(p.href)} />
              ))}
            </nav>

            <div className="mt-auto flex flex-col gap-1 pt-3">
              {visIndstillinger && <NavRaekke p={{ label: "Indstillinger", href: "/indstillinger", icon: Settings }} on={erAktiv("/indstillinger", sti, sp)} antal={0} />}
              <button type="button" className="cove-nav-raekke" onClick={() => setSupport(true)}>
                <LifeBuoy className="h-[19px] w-[19px] shrink-0" />
                <span className="cove-skjul-ikon">Hjælp</span>
              </button>
              <form action={logUd}>
                <button type="submit" className="cove-nav-raekke w-full" title={`Log ud (${bruger.initials})`}>
                  <LogOut className="h-[19px] w-[19px] shrink-0" />
                  <span className="cove-skjul-ikon">Log ud <span className="text-[color:var(--cove-tekst-3)]">· {bruger.initials}</span></span>
                </button>
              </form>
              {sidebjaelke.naeste && (
                <Link href="/kalender" className="cove-aftale cove-skjul-ikon">
                  <span className="block text-xs font-semibold text-[#5B92FF]">{naarTekst(sidebjaelke.naeste.dato)}</span>
                  <span className="block text-sm font-semibold leading-snug line-clamp-2">{sidebjaelke.naeste.emne}</span>
                  <span className="block text-xs text-[color:var(--cove-tekst-3)] truncate">
                    {typeTekst(sidebjaelke.naeste.type)}{sidebjaelke.naeste.kunde ? ` · ${sidebjaelke.naeste.kunde}` : ""}
                  </span>
                </Link>
              )}
            </div>
          </aside>

          <main className="cove-panel cove-midte">
            <div id="cove-midte-rul" className="cove-midte-rul">
              <div key={sti} className="cove-indhold">
                {sidetitel && <h1 className="cove-sidetitel">{sidetitel}</h1>}
                {children}
              </div>
              {/* Fokus og smalle skærme: højre kolonnes kort under indholdet */}
              <div className="cove-kort-under">{hoejre}</div>
            </div>
            <div className="cove-hjoerne">
              <button className="cove-ikonknap h-8 w-8" aria-label={valg.fokus ? "Afslut fokus" : "Fokus"} title={valg.fokus ? "Afslut fokus" : "Fokus"} onClick={() => setValg({ fokus: !valg.fokus })}>
                {valg.fokus ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button className="cove-ikonknap h-8 w-8" aria-label="Minimér" title="Minimér" onClick={() => setMinimeret(true)}>
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </main>

          <aside className="cove-panel cove-hoejre" aria-label="Årsmål og signaturer">{hoejre}</aside>
        </div>

        {/* Trækhåndtag: træk for at flytte vinduet, dobbeltklik centrerer */}
        <div
          className="cove-haandtag"
          role="separator"
          aria-label="Flyt vinduet (dobbeltklik for at centrere)"
          title="Træk for at flytte · dobbeltklik centrerer"
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            traek.current = { x: e.clientX, y: e.clientY, ox: flyt.x, oy: flyt.y };
          }}
          onPointerMove={(e) => {
            const t = traek.current;
            if (t) setFlyt({ x: t.ox + e.clientX - t.x, y: t.oy + e.clientY - t.y });
          }}
          onPointerUp={() => (traek.current = null)}
          onDoubleClick={() => setFlyt({ x: 0, y: 0 })}
        />
      </div>

      {minimeret && (
        <button className="cove-minipille" onClick={() => setMinimeret(false)}>
          <span className="cove-avatar h-7 w-7 text-[11px]" style={{ background: "#3B7BFF" }}>{(brand.markText ?? "CP").slice(0, 2)}</span>
          <span className="font-semibold">CRM-Pro</span>
          <span className="text-[color:var(--cove-tekst-3)]">tryk for at åbne</span>
        </button>
      )}

      {soeg && <CoveSoeg luk={() => setSoeg(false)} />}
      {support && <Hjaelp luk={() => setSupport(false)} />}

      <div className="lg:hidden">{mobilNav}</div>
    </div>
  );
}

function NavRaekke({ p, on, antal }: { p: NavItem; on: boolean; antal: number }) {
  return (
    <Link href={p.href} aria-current={on ? "page" : undefined} className={cn("cove-nav-raekke", on && "on")} title={p.label}>
      <p.icon className="h-[19px] w-[19px] shrink-0" />
      <span className="cove-skjul-ikon truncate flex-1">{p.label}</span>
      {antal > 0 && <span className="cove-badge">{antal > 99 ? "99+" : antal}</span>}
    </Link>
  );
}

const TYPER: Record<string, string> = { moede: "Møde", opkald: "Opkald", mail: "Mail", opgave: "Opgave", opfoelgning: "Opfølgning", note: "Note" };
const typeTekst = (t: string) => TYPER[t] ?? "Aktivitet";
function naarTekst(iso: string) {
  const d = new Date(iso);
  const nu = new Date();
  const dag = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const forskel = Math.round((dag(d) - dag(nu)) / 86_400_000);
  const kl = d.getHours() !== 12 && d.getHours() !== 0 ? ` · ${d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" })}` : "";
  if (forskel === 0) return `I dag${kl}`;
  if (forskel === 1) return `I morgen${kl}`;
  return `${d.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "short" })}${kl}`;
}

// ------------------------------------------------------------------
// Popovers og dialoger
// ------------------------------------------------------------------

function Segment<T extends string>({ valgt, valg, onValg, label }: { valgt: T; valg: { key: T; label: string }[]; onValg: (k: T) => void; label: string }) {
  return (
    <div className="cove-segment" role="radiogroup" aria-label={label}>
      {valg.map((v) => (
        <button key={v.key} role="radio" aria-checked={valgt === v.key} className={cn(valgt === v.key && "on")} onClick={() => onValg(v.key)}>
          {v.label}
        </button>
      ))}
    </div>
  );
}

function VisningsValg({ valg, setValg, onTema, luk }: { valg: CoveValg; setValg: (v: Partial<CoveValg>) => void; onTema: (t: Tema) => void; luk: () => void }) {
  return (
    <div className="cove-popover left-1/2 -translate-x-1/2 w-[320px]" role="dialog" aria-label="Visningsvalg">
      <div className="text-xs font-semibold uppercase tracking-wide text-[color:var(--cove-tekst-3)] mb-2">Udseende</div>
      <div className="flex flex-col gap-1 mb-3">
        {TEMAER.map((t) => (
          <button
            key={t.key}
            className={cn("cove-valgraekke", t.key === "cove" && "on")}
            onClick={() => {
              if (t.key !== "cove") {
                luk();
                onTema(t.key);
              }
            }}
          >
            <span className="font-medium">{t.label}</span>
            <span className="text-xs text-[color:var(--cove-tekst-3)]">{t.beskrivelse}</span>
          </button>
        ))}
      </div>
      <Valgrad label="Bue">
        <Segment label="Bue" valgt={valg.bue} onValg={(bue) => setValg({ bue })} valg={[{ key: "flad", label: "Flad" }, { key: "buet", label: "Buet" }, { key: "dyb", label: "Dyb" }]} />
      </Valgrad>
      <Valgrad label="Bevægelse">
        <Segment label="Bevægelse" valgt={valg.bevaegelse} onValg={(bevaegelse) => setValg({ bevaegelse })} valg={[{ key: "fuld", label: "Fuld" }, { key: "reduceret", label: "Reduceret" }]} />
      </Valgrad>
      <Valgrad label="Sidebjælke">
        <Segment label="Sidebjælke" valgt={valg.sidebjaelke} onValg={(sidebjaelke) => setValg({ sidebjaelke })} valg={[{ key: "tekst", label: "Tekst" }, { key: "ikoner", label: "Ikoner" }]} />
      </Valgrad>
    </div>
  );
}

function Valgrad({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}

function AlleSider({ nav, visIndstillinger }: { nav: NavItem[]; visIndstillinger: boolean }) {
  const alle = visIndstillinger ? [...nav, { label: "Indstillinger", href: "/indstillinger", icon: Settings }] : nav;
  return (
    <div className="cove-popover right-0 w-[360px]" role="dialog" aria-label="Alle sider">
      <div className="grid grid-cols-3 gap-1.5">
        {alle.map((p) => (
          <Link key={p.href} href={p.href} className="cove-sideflise">
            <p.icon className="h-5 w-5" />
            <span className="text-xs text-center leading-tight">{p.label}</span>
          </Link>
        ))}
      </div>
      <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-1 text-xs text-[color:var(--cove-tekst-2)]">
        <div className="flex justify-between"><span>Søg i alt</span><kbd className="cove-kbd">Ctrl K</kbd></div>
        <div className="flex justify-between"><span>Luk dialog eller menu</span><kbd className="cove-kbd">Esc</kbd></div>
      </div>
    </div>
  );
}

function Hjaelp({ luk }: { luk: () => void }) {
  return (
    <div className="cove-dialog-bag" onClick={luk}>
      <div className="cove-dialog" role="dialog" aria-modal="true" aria-labelledby="hjaelp-titel" onClick={(e) => e.stopPropagation()}>
        <h2 id="hjaelp-titel" className="text-xl font-semibold">Hjælp til CRM-Pro</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm text-[color:var(--cove-tekst-2)]">
          <li><b className="text-[color:var(--cove-tekst)]">Søg</b> — klik på adressefeltet øverst eller tryk Ctrl K for at finde kunder, kontakter, opportunities og ordrer.</li>
          <li><b className="text-[color:var(--cove-tekst)]">Aa</b> — vælg udseende: Cove eller det nordiske design, hvor meget vinduet buer, bevægelse og sidebjælke.</li>
          <li><b className="text-[color:var(--cove-tekst)]">Fokus</b> — knappen nederst til højre giver indholdet hele bredden.</li>
          <li><b className="text-[color:var(--cove-tekst)]">Årsmål og Signaturer</b> — højre kolonne viser årsværdien mod målet og de tilbud, der venter på kundens accept.</li>
          <li><b className="text-[color:var(--cove-tekst)]">Flyt vinduet</b> — træk i håndtaget under vinduet; dobbeltklik centrerer det igen.</li>
        </ul>
        <div className="mt-5 flex justify-end">
          <button className="cove-knap-primaer px-6" onClick={luk} autoFocus>Færdig</button>
        </div>
      </div>
    </div>
  );
}
