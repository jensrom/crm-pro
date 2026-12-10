"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { markerMailSendt } from "@/app/actions/fornyelser";

type Kontakt = { id: string; navn: string; fornavn: string; email: string | null; titel: string | null };

/**
 * Mailen til kunden om fornyelse. Teksten er flettet på serveren — kun
 * %KONTAKTPERSON% sættes her, så den følger den valgte kontakt, indtil man
 * selv retter i teksten. "Åbn i mailprogram" åbner en færdig mail (Outlook
 * o.l.) og markerer sagen som "Mail sendt".
 */
export function Fornyelsesmail({
  sagId,
  kontakter,
  valgtId,
  emne,
  tekst,
  skrive,
}: {
  sagId: string;
  kontakter: Kontakt[];
  valgtId: string | null;
  emne: string;
  tekst: string;
  skrive: boolean;
}) {
  const medMail = kontakter.filter((k) => k.email);
  const [kontaktId, setKontaktId] = useState(valgtId && medMail.some((k) => k.id === valgtId) ? valgtId : medMail[0]?.id ?? "");
  const kontakt = medMail.find((k) => k.id === kontaktId) ?? null;
  const [manuelTil, setManuelTil] = useState("");
  const [egetEmne, setEgetEmne] = useState<string | null>(null);
  const [egenTekst, setEgenTekst] = useState<string | null>(null);
  const [kopieret, setKopieret] = useState(false);
  const [, start] = useTransition();

  const hilsen = kontakt?.fornavn || "";
  const flet = (t: string) => t.replace(/%KONTAKTPERSON%/gi, hilsen).replace(/^Hej \n/, "Hej\n");
  const vistEmne = egetEmne ?? flet(emne);
  const vistTekst = egenTekst ?? flet(tekst);
  const til = kontakt?.email ?? manuelTil.trim();

  const mailto = useMemo(() => {
    const q = (s: string) => encodeURIComponent(s.replace(/\r?\n/g, "\r\n"));
    return `mailto:${encodeURIComponent(til)}?subject=${q(vistEmne)}&body=${q(vistTekst)}`;
  }, [til, vistEmne, vistTekst]);

  async function kopier() {
    try {
      await navigator.clipboard.writeText(`${vistEmne}\n\n${vistTekst}`);
      setKopieret(true);
      setTimeout(() => setKopieret(false), 1800);
    } catch {
      // Udklipsholderen kan være blokeret — teksten kan stadig markeres og kopieres
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="fm-til">Til</Label>
          {medMail.length > 0 ? (
            <Select id="fm-til" value={kontaktId} onChange={(e) => setKontaktId(e.target.value)}>
              {medMail.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.navn}{k.titel ? `, ${k.titel}` : ""} · {k.email}
                </option>
              ))}
            </Select>
          ) : (
            <Input id="fm-til" type="email" value={manuelTil} onChange={(e) => setManuelTil(e.target.value)} placeholder="navn@kunde.dk" />
          )}
          {medMail.length === 0 && <p className="mt-1 text-xs text-muted-foreground">Kunden har ingen kontakt med mail — skriv adressen her eller opret kontakten på kunden.</p>}
        </div>
        <div>
          <Label htmlFor="fm-emne">Emne</Label>
          <Input id="fm-emne" value={vistEmne} onChange={(e) => setEgetEmne(e.target.value)} />
        </div>
      </div>
      <div>
        <Label htmlFor="fm-tekst">Tekst</Label>
        <Textarea id="fm-tekst" value={vistTekst} onChange={(e) => setEgenTekst(e.target.value)} className="min-h-[260px] leading-relaxed" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {skrive && (
          <a
            href={til ? mailto : undefined}
            aria-disabled={!til}
            onClick={(e) => {
              if (!til) return e.preventDefault();
              start(() => markerMailSendt(sagId, kontakt?.id ?? null, til));
            }}
            className={`knap-glossy inline-flex items-center justify-center gap-2 font-medium rounded-lg text-xs px-3 py-1.5 h-8 ${til ? "" : "pointer-events-none opacity-50"}`}
          >
            <Mail className="h-3.5 w-3.5" /> Åbn i mailprogram
          </a>
        )}
        <Button type="button" size="sm" variant="secondary" onClick={kopier}>
          {kopieret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {kopieret ? "Kopieret" : "Kopiér tekst"}
        </Button>
        {(egetEmne != null || egenTekst != null) && (
          <button type="button" onClick={() => { setEgetEmne(null); setEgenTekst(null); }} className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline">
            Nulstil til skabelonen
          </button>
        )}
      </div>
    </div>
  );
}
