import Link from "next/link";
import { ExternalLink, KeyRound, Pencil } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { KopierTekst } from "@/components/kunder/KopierTekst";
import { dagTekst } from "@/lib/perioder";
import { isoDato } from "@/lib/dokumenter";
import { kroner, tal } from "@/lib/format";
import {
  aftaleperiode,
  beregnetAarspris,
  bevispris,
  erPerpetual,
  faktureringspris,
  leverandoerPeriode,
  type AftaleLinje,
} from "@/lib/licensaftale";
import { gemLicensdata } from "@/app/actions/kunder";

type Linje = AftaleLinje & {
  id: string;
  licenseKeys: string | null;
  accountId: string | null;
  subscriberName: string | null;
  contactId: string | null;
  agreementNumber: string | null;
  agreementType: string | null;
  agreementGroup: number | null;
  inSalesforce: boolean;
  euroPrice: number | null;
  noRenewal: boolean;
};

type Kontakt = { id: string; navn: string; email: string | null; phone: string | null };

const periode = (p: { fra: Date | null; til: Date | null } | null) =>
  p && (p.fra || p.til) ? `${p.fra ? dagTekst(p.fra) : "–"} – ${p.til ? dagTekst(p.til) : "–"}` : null;

/** Lille grå markering af hvor værdien kommer fra. */
const Kilde = ({ children }: { children: React.ReactNode }) => <span className="text-[11px] text-muted-foreground">{children}</span>;

/**
 * Licensnøgle og aftaledata på én licenslinje. Felterne følger reglerne i
 * lib/licensaftale.ts: tomt = hentes fra systemet (aftalens periode, beregnet
 * pris, kundens navn), udfyldt = bevidst afvigelse, som markeres.
 */
export function Licensdata({
  kundeId,
  l,
  redigerer,
  skrive,
  kontakter,
  kundenavn,
  kundensKonto,
  aftaletyper,
  salesforce,
}: {
  kundeId: string;
  l: Linje;
  redigerer: boolean;
  skrive: boolean;
  kontakter: Kontakt[];
  kundenavn: string;
  /** Kundens gamle konto-id — gælder, når produktet ikke har sit eget */
  kundensKonto: string | null;
  aftaletyper: string[];
  /** Ordre på aftalen med Salesforce-link */
  salesforce: { nr: string; url: string } | null;
}) {
  const perpetual = erPerpetual(l);
  const aftale = aftaleperiode(l);
  const lev = leverandoerPeriode(l);
  const beregnet = beregnetAarspris(l);
  const fakt = faktureringspris(l);
  const bevis = bevispris(l);
  const kontakt = kontakter.find((k) => k.id === l.contactId) ?? null;
  const base = `/kunder/${kundeId}?fane=produkter&linje=${l.id}`;

  if (redigerer && skrive) {
    return (
      <Card>
        <CardHeader title="Licensnøgle & aftale" description="Tomme felter følger systemet. Udfyld kun, hvor aftalen afviger." />
        <CardBody>
          <form action={gemLicensdata.bind(null, kundeId, l.id)} className="flex flex-col gap-3">
            <div>
              <Label htmlFor="ld-noegler">Licensnøgle</Label>
              <Textarea
                id="ld-noegler"
                name="licenseKeys"
                defaultValue={l.licenseKeys ?? ""}
                spellCheck={false}
                className="min-h-[170px] font-mono text-[13px] leading-relaxed"
                placeholder={"IDUS IS Standard, 5 user\n--> Customer ID: 000\n--> Password: xxxx\n--> IdusKey: 0000000000"}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {perpetual ? (
                <>
                  <div><Label htmlFor="ld-af">Aftale fra</Label><Input id="ld-af" name="agreementStart" type="date" defaultValue={isoDato(l.agreementStart ?? null)} /></div>
                  <div><Label htmlFor="ld-at" hint="giver påmindelse og fornyelse">Aftale til</Label><Input id="ld-at" name="agreementEnd" type="date" defaultValue={isoDato(l.agreementEnd ?? null)} /></div>
                </>
              ) : (
                <p className="col-span-2 text-xs text-muted-foreground">
                  Aftale dato er abonnementets periode ({periode(aftale) ?? "–"}) og rettes i licenslinjen.
                </p>
              )}
              <div><Label htmlFor="ld-lf" hint="tom = følger aftalen">Lev. aftale fra</Label><Input id="ld-lf" name="supplierStart" type="date" defaultValue={isoDato(l.supplierStart ?? null)} /></div>
              <div><Label htmlFor="ld-lt">Lev. aftale til</Label><Input id="ld-lt" name="supplierEnd" type="date" defaultValue={isoDato(l.supplierEnd ?? null)} /></div>
              <div className="col-span-2">
                <Label htmlFor="ld-konto" hint={kundensKonto ? "tom = kundens konto-id" : undefined}>Idus konto-id</Label>
                <Input id="ld-konto" name="accountId" maxLength={60} defaultValue={l.accountId ?? ""} placeholder={kundensKonto ?? ""} className="font-mono" />
              </div>
              <div className="col-span-2"><Label htmlFor="ld-navn" hint="tom = kundens navn">Navn på abonnent</Label><Input id="ld-navn" name="subscriberName" defaultValue={l.subscriberName ?? ""} placeholder={kundenavn} /></div>
              <div className="col-span-2">
                <Label htmlFor="ld-kp">Kontaktperson</Label>
                <Select id="ld-kp" name="contactId" defaultValue={l.contactId ?? ""}>
                  <option value="">Ingen valgt</option>
                  {kontakter.map((k) => <option key={k.id} value={k.id}>{k.navn}{k.email ? ` · ${k.email}` : ""}</option>)}
                </Select>
              </div>
              <div className="col-span-2"><Label htmlFor="ld-nr">Abonnementsnr.</Label><Input id="ld-nr" name="agreementNumber" defaultValue={l.agreementNumber ?? ""} className="font-mono" placeholder="fx PUS_DUS_00000000" /></div>
              <div>
                <Label htmlFor="ld-type">Aftaletype</Label>
                <Input id="ld-type" name="agreementType" list="ld-typer" defaultValue={l.agreementType ?? ""} placeholder="fx PUS" />
                <datalist id="ld-typer">{aftaletyper.map((t) => <option key={t} value={t} />)}</datalist>
              </div>
              <div><Label htmlFor="ld-grp">Aftalegruppe</Label><Input id="ld-grp" name="agreementGroup" type="number" defaultValue={l.agreementGroup ?? ""} /></div>
              <div>
                <Label htmlFor="ld-fp" hint="pr. år, tom = beregnet">Faktureringspris</Label>
                <Input id="ld-fp" name="invoicePrice" inputMode="decimal" defaultValue={l.invoicePrice ?? ""} placeholder={beregnet != null ? tal(beregnet) : "ingen pris på licensen"} />
              </div>
              <div>
                <Label htmlFor="ld-bp" hint="tom = faktureringspris">Bevispris</Label>
                <Input id="ld-bp" name="certificatePrice" inputMode="decimal" defaultValue={l.certificatePrice ?? ""} placeholder={fakt != null ? tal(fakt) : ""} />
              </div>
              <div><Label htmlFor="ld-ep">Europris (€)</Label><Input id="ld-ep" name="euroPrice" inputMode="decimal" defaultValue={l.euroPrice ?? ""} /></div>
              <div className="flex flex-col justify-end gap-2 pb-1 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" name="inSalesforce" defaultChecked={l.inSalesforce} className="accent-[hsl(var(--primary))]" /> I Salesforce</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="noRenewal" defaultChecked={l.noRenewal} className="accent-[hsl(var(--primary))]" /> Bliver ikke forlænget</label>
              </div>
            </div>
            {perpetual && (
              <p className="text-xs text-muted-foreground">
                Faktureringsprisen er PUS-prisen pr. år. Den beregnes af &quot;Aftalt pris pr. bruger/md.&quot; på licenslinjen, eller indtastes her.
              </p>
            )}
            <div className="flex items-center justify-end gap-2">
              <Link href={base} scroll={false}><Button size="sm" variant="ghost" type="button">Annullér</Button></Link>
              <Button size="sm" type="submit">Gem</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    );
  }

  const raekker: { k: string; v: React.ReactNode; kilde?: string; mono?: string }[] = [];
  if (aftale) raekker.push({ k: "Aftale dato", v: periode(aftale), kilde: perpetual ? undefined : "abonnementets periode" });
  if (lev) raekker.push({ k: "Lev. aftale dato", v: periode(lev), kilde: lev.egen ? "egen dato" : "følger aftalen" });
  const konto = l.accountId ?? kundensKonto;
  if (konto) raekker.push({ k: "Idus konto-id", v: konto, kilde: l.accountId ? undefined : "kundens konto-id", mono: konto });
  raekker.push({ k: "Navn på abonnent", v: l.subscriberName ?? kundenavn, kilde: l.subscriberName ? undefined : "kundens navn" });
  if (kontakt) raekker.push({ k: "Kontaktperson", v: kontakt.navn + (kontakt.phone ? ` · ${kontakt.phone}` : "") });
  if (l.agreementNumber) raekker.push({ k: "Abonnementsnr.", v: l.agreementNumber, mono: l.agreementNumber });
  if (l.agreementType) raekker.push({ k: "Aftaletype", v: l.agreementType });
  if (l.agreementGroup != null) raekker.push({ k: "Aftalegruppe", v: String(l.agreementGroup) });
  if (fakt != null) raekker.push({ k: "Faktureringspris", v: `${kroner(fakt)} pr. år`, kilde: l.invoicePrice != null ? (beregnet != null && beregnet !== l.invoicePrice ? `fast pris · beregnet ${kroner(beregnet)}` : "fast pris") : "beregnet" });
  if (bevis != null) raekker.push({ k: "Bevispris", v: kroner(bevis), kilde: l.certificatePrice != null ? "egen pris" : "= faktureringspris" });
  if (l.euroPrice != null) raekker.push({ k: "Europris", v: `${tal(l.euroPrice, l.euroPrice % 1 ? 2 : 0)} €` });

  const iSalesforce = l.inSalesforce || !!salesforce;

  return (
    <Card>
      <CardHeader
        title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" /> Licensnøgle & aftale</span>}
        action={
          skrive ? (
            <Link href={`${base}&rediger=licens`} scroll={false} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <Pencil className="h-3.5 w-3.5" /> Rediger
            </Link>
          ) : null
        }
      />
      <CardBody className="flex flex-col gap-4">
        {l.licenseKeys ? (
          <div className="rounded-lg border border-border bg-muted/40">
            <div className="flex items-center justify-between px-3 pt-2">
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Licensnøgle</span>
              <KopierTekst tekst={l.licenseKeys} />
            </div>
            <pre className="px-3 pb-3 pt-1.5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-all select-all">{l.licenseKeys}</pre>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Ingen licensnøgle registreret.</p>
        )}
        {(iSalesforce || l.noRenewal) && (
          <div className="flex flex-wrap items-center gap-2">
            {salesforce ? (
              <a href={salesforce.url} target="_blank" rel="noopener noreferrer">
                <Badge variant="info"><ExternalLink className="h-3 w-3 mr-1" />I Salesforce · {salesforce.nr}</Badge>
              </a>
            ) : (
              iSalesforce && <Badge variant="info">I Salesforce</Badge>
            )}
            {l.noRenewal && <Badge variant="danger">Bliver ikke forlænget</Badge>}
          </div>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {raekker.map((r) => (
            <div key={r.k} className="contents">
              <dt className="text-muted-foreground">{r.k}</dt>
              <dd className="tabular flex flex-wrap items-baseline gap-x-2 min-w-0">
                <span className={r.mono ? "font-mono break-all" : ""}>{r.v}</span>
                {r.mono && <KopierTekst tekst={r.mono} label="" />}
                {r.kilde && <Kilde>{r.kilde}</Kilde>}
              </dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
