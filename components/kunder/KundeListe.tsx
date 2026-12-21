"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PRIORITET, findKundestatus } from "@/lib/labels";
import { kroner, millioner, procent, tal } from "@/lib/format";
import type { KundeProdukt } from "@/lib/kundeprodukter";

export type { KundeProdukt };

export type Raekke = {
  id: string;
  name: string;
  /** Kundenummer som tekst, fx K-00012 */
  nummer: string;
  afdeling: string | null;
  country: string;
  industry: string | null;
  produkter: KundeProdukt[];
  /** Har kunden mindst ét aktivt produkt? Vises kun som ja/nej. */
  harProdukter: boolean;
  seats: number;
  aktive: number;
  udnyttelse: number | null;
  aarsvaerdi: number;
  udenPris: boolean;
  employees: number | null;
  revenueMdkk: number | null;
  priority: string | null;
  status: string | null;
  fuld: boolean;
  isHot: boolean;
  /** Kun inaktive: hvornår kunden blev sat inaktiv (ISO) */
  inaktivSiden: string | null;
};

type Noegle = Exclude<keyof Raekke, "produkter" | "inaktivSiden">;

const KOLONNER: { key: Noegle; label: string; tal?: boolean; gruppe?: "kontekst" }[] = [
  { key: "name", label: "Kunde" },
  { key: "status", label: "Tilstand" },
  { key: "country", label: "Land" },
  { key: "industry", label: "Branche" },
  { key: "harProdukter", label: "Aktive produkter" },
  { key: "seats", label: "Licenser", tal: true },
  { key: "aktive", label: "Aktive", tal: true },
  { key: "udnyttelse", label: "Udnyt.", tal: true },
  { key: "aarsvaerdi", label: "Årsværdi", tal: true },
  { key: "employees", label: "Ansatte", tal: true, gruppe: "kontekst" },
  { key: "revenueMdkk", label: "Omsætning", tal: true, gruppe: "kontekst" },
  { key: "priority", label: "Prioritet" },
];

export function KundeListe({ raekker, initialHotKun = false, inaktive = false }: { raekker: Raekke[]; initialHotKun?: boolean; inaktive?: boolean }) {
  const [soeg, setSoeg] = useState("");
  const [land, setLand] = useState("alle");
  const [branche, setBranche] = useState("alle");
  const [produkt, setProdukt] = useState("alle");
  const [hotKun, setHotKun] = useState(initialHotKun);
  const [noegle, setNoegle] = useState<Noegle>("seats");
  const [retning, setRetning] = useState(-1);

  const brancher = useMemo(
    () => Array.from(new Set(raekker.map((r) => r.industry).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, "da-DK")),
    [raekker]
  );
  const produktnavne = useMemo(
    () => Array.from(new Set(raekker.flatMap((r) => r.produkter.map((p) => p.navn)))).sort((a, b) => a.localeCompare(b, "da-DK")),
    [raekker]
  );

  const synlige = useMemo(() => {
    const q = soeg.trim().toLowerCase();
    const ud = raekker.filter(
      (r) =>
        (land === "alle" || r.country === land) &&
        (branche === "alle" || r.industry === branche) &&
        (produkt === "alle" || (produkt === "ingen" ? r.produkter.length === 0 : r.produkter.some((p) => p.navn === produkt))) &&
        (!hotKun || r.isHot) &&
        (!q || `${r.name} ${r.afdeling ?? ""} ${r.nummer}`.toLowerCase().includes(q))
    );
    ud.sort((a, b) => {
      const x = a[noegle];
      const y = b[noegle];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === "string" && typeof y === "string") return x.localeCompare(y, "da-DK") * retning;
      if (typeof x === "boolean" && typeof y === "boolean") return (Number(x) - Number(y)) * retning || a.name.localeCompare(b.name, "da-DK");
      return (Number(x) - Number(y)) * retning;
    });
    return ud;
  }, [raekker, soeg, land, branche, produkt, hotKun, noegle, retning]);

  function sorter(k: Noegle) {
    if (k === noegle) setRetning((r) => -r);
    else {
      setNoegle(k);
      setRetning(typeof raekker[0]?.[k] === "string" ? 1 : -1);
    }
  }

  const sumSeats = synlige.reduce((s, r) => s + r.seats, 0);
  const sumVaerdi = synlige.reduce((s, r) => s + r.aarsvaerdi, 0);
  const manglerPris = synlige.filter((r) => r.udenPris).length;

  return (
    <div className="bg-card border border-border rounded-xl">
      <div className="grid grid-cols-2 gap-2.5 px-4 py-3.5 border-b border-border sm:flex sm:flex-wrap sm:items-center sm:px-5">
        <Input type="search" value={soeg} onChange={(e) => setSoeg(e.target.value)} placeholder="Søg kunde…" aria-label="Søg kunde" className="col-span-2 w-full sm:w-52" />
        <Select value={land} onChange={(e) => setLand(e.target.value)} aria-label="Filtrér på land" className="w-full sm:w-36">
          <option value="alle">Alle lande</option>
          <option value="Danmark">Danmark</option>
          <option value="Færøerne">Færøerne</option>
        </Select>
        <Select value={produkt} onChange={(e) => setProdukt(e.target.value)} aria-label="Filtrér på produkt" className="w-full sm:w-44">
          <option value="alle">Alle produkter</option>
          {produktnavne.map((p) => <option key={p} value={p}>{p}</option>)}
          <option value="ingen">Uden produkter</option>
        </Select>
        <Select value={branche} onChange={(e) => setBranche(e.target.value)} aria-label="Filtrér på branche" className="w-full sm:w-48">
          <option value="alle">Alle brancher</option>
          {brancher.map((b) => <option key={b} value={b}>{b}</option>)}
        </Select>
        <button
          type="button"
          onClick={() => setHotKun((v) => !v)}
          aria-pressed={hotKun}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg border text-xs font-medium transition-colors",
            hotKun ? "border-orange-500 bg-orange-500/10 text-orange-600" : "border-border text-muted-foreground hover:bg-secondary"
          )}
        >
          <Flame className="h-3.5 w-3.5" />
          Hot
        </button>
        <div className="col-span-2 sm:ml-auto text-xs text-muted-foreground tabular">
          {synlige.length} af {raekker.length} kunder · {tal(sumSeats)} licenser · {kroner(sumVaerdi)}/år
          {manglerPris > 0 && ` · ${manglerPris} med licenser uden pris`}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground border-b border-border bg-card">
              {KOLONNER.map((k) => (
                <th key={k.key} className={cn("px-3 py-2.5 font-medium whitespace-nowrap", k.tal && "text-right", k.gruppe === "kontekst" && "text-muted-foreground/70")}>
                  <button onClick={() => sorter(k.key)} className="inline-flex items-center gap-1 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
                    {k.label}
                    {noegle === k.key && <span aria-hidden>{retning === 1 ? "▲" : "▼"}</span>}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {synlige.map((r) => {
              const p = r.priority ? PRIORITET[r.priority] : null;
              return (
                <tr key={r.id} className="border-b border-border/60 last:border-0 even:bg-muted/45 hover:bg-primary/[0.05] transition-colors">
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <Link href={`/kunder/${r.id}`} className="font-medium hover:text-primary inline-flex items-center gap-1.5" title={`${r.nummer}${r.afdeling ? ` · ${r.afdeling}` : ""}`}>
                      {r.name}
                      {r.afdeling && <span className="text-xs font-normal text-muted-foreground">· {r.afdeling}</span>}
                      {r.isHot && <Flame className="h-3.5 w-3.5 text-orange-500 shrink-0" aria-label="Hot" />}
                    </Link>
                    {r.inaktivSiden && (
                      <span className="ml-2 text-xs text-muted-foreground">inaktiv siden {new Date(r.inaktivSiden).toLocaleDateString("da-DK", { day: "numeric", month: "short", year: "numeric" })}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: findKundestatus(r.status).bg }} aria-hidden />
                      {findKundestatus(r.status).label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{r.country}</td>
                  <td className="px-3 py-2.5 text-muted-foreground whitespace-nowrap">{r.industry ?? "–"}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {r.harProdukter ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <span className="h-2 w-2 rounded-full bg-success shrink-0" aria-hidden />
                        Ja
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="h-2 w-2 rounded-full border border-muted-foreground/60 shrink-0" aria-hidden />
                        Nej
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">{r.seats}</td>
                  <td className="px-3 py-2.5 text-right tabular">{r.aktive}</td>
                  <td className={cn("px-3 py-2.5 text-right tabular", r.fuld && "text-danger font-semibold")}>{procent(r.udnyttelse)}</td>
                  <td className="px-3 py-2.5 text-right tabular whitespace-nowrap">{r.aarsvaerdi > 0 ? kroner(r.aarsvaerdi) : "–"}</td>
                  <td className="px-3 py-2.5 text-right tabular text-muted-foreground">{tal(r.employees)}</td>
                  <td className="px-3 py-2.5 text-right tabular text-muted-foreground whitespace-nowrap">{millioner(r.revenueMdkk)}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{p ? <Badge variant={p.variant}>{p.label}</Badge> : "–"}</td>
                </tr>
              );
            })}
            {synlige.length === 0 && (
              <tr>
                <td colSpan={KOLONNER.length} className="px-5 py-10 text-center text-sm text-muted-foreground">
                  {raekker.length === 0 && inaktive ? "Ingen inaktive kunder." : "Ingen kunder matcher filtrene."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
