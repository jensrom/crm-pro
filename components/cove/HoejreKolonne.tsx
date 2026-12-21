"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { ChevronRight, FileSignature, MoreHorizontal } from "lucide-react";
import { kortBeloeb } from "@/lib/format";
import { useToast } from "@/components/cove/Toast";
import { Taeller } from "@/components/cove/Taeller";
import { paamindTilbud } from "@/app/actions/cove";
import type { Aarsmaal, Signaturer } from "@/lib/cove";

/** Cove: højre kolonne med Årsmål og Signaturer — synlig på alle sider. */
export function HoejreKolonne({
  aarsmaal,
  signaturer,
  kanJustere,
  kanPaaminde,
}: {
  aarsmaal: Aarsmaal;
  signaturer: Signaturer;
  kanJustere: boolean;
  kanPaaminde: boolean;
}) {
  return (
    <>
      <AarsmaalKort a={aarsmaal} kanJustere={kanJustere} />
      <SignaturKort s={signaturer} kanPaaminde={kanPaaminde} />
    </>
  );
}

// ------------------------------------------------------------------
// Årsmål: halvcirkel-måler med et segment pr. produktfamilie
// ------------------------------------------------------------------

const R = 96;
const OMKREDS = Math.PI * R; // halvcirklens længde

function AarsmaalKort({ a, kanJustere }: { a: Aarsmaal; kanJustere: boolean }) {
  const [klar, setKlar] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setKlar(true));
    return () => cancelAnimationFrame(t);
  }, []);
  // Målerens fulde bue = årsmålet (eller den nuværende værdi, hvis der ikke er sat et mål)
  const fuld = Math.max(a.maal ?? 0, a.nu, 1);
  const pct = a.maal ? Math.round((a.nu / a.maal) * 100) : null;
  let start = 0;

  return (
    <section className="cove-kort">
      <div className="flex items-center justify-between gap-2">
        <h2 className="cove-kort-titel">Årsmål</h2>
        <div className="flex items-center gap-1.5">
          <span className="cove-pille-lille">Årsværdi</span>
          {kanJustere && (
            <Link href="/indstillinger/katalog" aria-label="Indstil årsmål" className="cove-ikonknap h-7 w-7">
              <MoreHorizontal className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>

      <div className="relative mx-auto mt-3 w-[240px] max-w-full">
        <svg viewBox="0 0 240 132" className="w-full" aria-hidden>
          <path d={`M 24 120 A ${R} ${R} 0 0 1 216 120`} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth="16" strokeLinecap="round" />
          {a.segmenter.map((s) => {
            const laengde = (s.vaerdi / fuld) * OMKREDS;
            const el = (
              <path
                key={s.navn}
                d={`M 24 120 A ${R} ${R} 0 0 1 216 120`}
                fill="none"
                stroke={s.farve}
                strokeWidth="16"
                strokeDasharray={`${klar ? Math.max(laengde - 2, 0) : 0} ${OMKREDS * 2}`}
                strokeDashoffset={-start}
                style={{ transition: "stroke-dasharray .9s cubic-bezier(.22,1,.36,1)" }}
              />
            );
            start += laengde;
            return el;
          })}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="text-[26px] font-bold leading-none tabular"><Taeller tekst={kortBeloeb(a.nu)} /></div>
          <div className="mt-1 text-xs text-[color:var(--cove-tekst-2)]">
            {a.maal ? <>af {kortBeloeb(a.maal)}</> : "intet mål sat"}
          </div>
        </div>
      </div>
      {a.maal != null && (
        <p className="mt-2 text-center text-xs text-[color:var(--cove-tekst-3)] tabular">
          {pct} % nået · {a.nu >= a.maal ? "målet er nået" : `${kortBeloeb(a.maal - a.nu)} mangler`}
        </p>
      )}

      <ul className="mt-4 flex flex-col gap-1.5">
        {a.segmenter.slice(0, 6).map((s) => (
          <li key={s.navn} className="flex flex-col gap-1 text-[13px]">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-[3px] shrink-0" style={{ background: s.farve }} />
              <span className="truncate flex-1 text-[color:var(--cove-tekst-2)]">{s.navn}</span>
              <span className="font-semibold tabular whitespace-nowrap">
                {kortBeloeb(s.vaerdi)}
                {s.maal ? <span className="font-normal text-[color:var(--cove-tekst-3)]"> / {kortBeloeb(s.maal)}</span> : null}
              </span>
            </div>
            {s.maal ? (
              <div className="ml-5 h-1 rounded-full bg-white/10 overflow-hidden" aria-hidden>
                <div className="h-full rounded-full" style={{ width: `${Math.min(100, (s.vaerdi / s.maal) * 100)}%`, background: s.farve }} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {kanJustere && (
        <Link href="/indstillinger/katalog" className="cove-knap-primaer mt-4 w-full">
          {a.maal ? "Justér mål i Kataloget" : "Sæt årsmål i Kataloget"}
        </Link>
      )}
    </section>
  );
}

// ------------------------------------------------------------------
// Signaturer: tilbud der venter på kundens accept
// ------------------------------------------------------------------

const dage = (fra: Date, til: Date) => Math.round((til.getTime() - fra.getTime()) / 86_400_000);
const siden = (iso: string | null) => {
  if (!iso) return "ikke sendt endnu";
  const d = dage(new Date(iso), new Date());
  return d <= 0 ? "sendt i dag" : d === 1 ? "sendt i går" : `sendt for ${d} dage siden`;
};

function SignaturKort({ s, kanPaaminde }: { s: Signaturer; kanPaaminde: boolean }) {
  return (
    <section className="cove-kort">
      <div className="flex items-center justify-between gap-2">
        <h2 className="cove-kort-titel">Signaturer</h2>
        <span className="cove-pille-lille">{s.antal} venter</span>
      </div>
      {s.raekker.length === 0 ? (
        <p className="mt-3 text-sm text-[color:var(--cove-tekst-3)]">Ingen tilbud venter på accept.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {s.raekker.map((r) => <SignaturRaekke key={r.id} r={r} kanPaaminde={kanPaaminde} />)}
        </ul>
      )}
      <Link href="/ordrer?type=tilbud" className="mt-3 inline-flex items-center gap-0.5 text-sm font-medium text-[#5B92FF] hover:underline">
        Vis alle <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}

function SignaturRaekke({ r, kanPaaminde }: { r: Signaturer["raekker"][number]; kanPaaminde: boolean }) {
  const toast = useToast();
  const [, start] = useTransition();
  const [sendt, setSendt] = useState(siden(r.sendt));
  const nu = new Date();
  const til = r.gyldigTil ? new Date(r.gyldigTil) : null;
  const udloebet = til ? til < nu : false;
  // Fremdrift: hvor langt tilbuddets gyldighed er brugt
  const fra = new Date(r.sendt ?? r.oprettet);
  const fremdrift = til ? Math.min(1, Math.max(0, dage(fra, nu) / Math.max(1, dage(fra, til)))) : 0.5;

  function paamind() {
    if (r.mail) {
      const emne = encodeURIComponent(`Påmindelse: tilbud ${r.nr}`);
      const tekst = encodeURIComponent(
        `Hej${r.attn ? ` ${r.attn.split(" ")[0]}` : ""}\r\n\r\nVi sendte jer tilbud ${r.nr}${til ? `, som er gyldigt til ${til.toLocaleDateString("da-DK")}` : ""}. Har I haft mulighed for at se på det?\r\n\r\nSvar blot på denne mail, hvis I har spørgsmål eller ønsker ændringer.\r\n\r\nMed venlig hilsen`
      );
      window.location.href = `mailto:${encodeURIComponent(r.mail)}?subject=${emne}&body=${tekst}`;
    }
    start(async () => {
      await paamindTilbud(r.id);
      setSendt("påmindet nu");
      toast(r.mail ? `Påmindelse om ${r.nr} er klar i dit mailprogram` : `Påmindelse om ${r.nr} noteret — tilbuddet har ingen mailadresse`);
    });
  }

  return (
    <li className="flex gap-3">
      <span className="cove-ikonfelt h-9 w-9 shrink-0"><FileSignature className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <Link href={`/ordrer/${r.id}`} className="truncate text-sm font-semibold hover:underline">{r.nr}</Link>
          <span className={`text-[11px] tabular shrink-0 ${udloebet ? "text-[#E5484D]" : "text-[color:var(--cove-tekst-2)]"}`}>
            {til ? (udloebet ? "udløbet" : `til ${til.toLocaleDateString("da-DK", { day: "2-digit", month: "2-digit" })}`) : "ingen frist"}
          </span>
        </div>
        <div className="truncate text-xs text-[color:var(--cove-tekst-3)]">{r.kunde} · {sendt}</div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-1 flex-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${fremdrift * 100}%`, background: udloebet ? "#E5484D" : "#3B7BFF" }} />
          </div>
          {kanPaaminde && (udloebet ? (
            // Udløbet tilbud: åbn det, så det kan forlænges eller laves om
            <Link href={`/ordrer/${r.id}`} className="cove-pille-knap">Forny</Link>
          ) : (
            <button type="button" onClick={paamind} className="cove-pille-knap">Påmind</button>
          ))}
        </div>
      </div>
    </li>
  );
}
