import Link from "next/link";
import { KeyRound, Pencil } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { KopierTekst } from "@/components/kunder/KopierTekst";
import { dagTekst } from "@/lib/perioder";
import { isoDato } from "@/lib/dokumenter";
import { tal } from "@/lib/format";
import { gemLicensdata } from "@/app/actions/kunder";

type Linje = {
  id: string;
  licenseKeys: string | null;
  subscriberName: string | null;
  contactPerson: string | null;
  agreementNumber: string | null;
  agreementType: string | null;
  agreementGroup: number | null;
  inSalesforce: boolean;
  certificatePrice: number | null;
  invoicePrice: number | null;
  euroPrice: number | null;
  agreementStart: Date | null;
  agreementEnd: Date | null;
  supplierStart: Date | null;
  supplierEnd: Date | null;
  noRenewal: boolean;
  product: { licenseModel: string };
};

const beloeb = (n: number | null, valuta = "kr.") => (n == null ? null : `${tal(n, n % 1 ? 2 : 0)} ${valuta}`);
const periode = (fra: Date | null, til: Date | null) => (fra || til ? `${fra ? dagTekst(fra) : "–"} – ${til ? dagTekst(til) : "–"}` : null);

/**
 * Licensnøgle og aftaledata på én licenslinje: kundens nøgler (fx IdusKey,
 * Customer ID og password), abonnementsnummer, priser og datoer.
 * Vises som opslag; "Rediger" åbner felterne.
 */
export function Licensdata({
  kundeId,
  l,
  aftale,
  redigerer,
  skrive,
  kontakter,
  kundenavn,
  aftaletyper,
}: {
  kundeId: string;
  l: Linje;
  /** Abonnementers aftaleperiode (start → udløb). Perpetual bruger agreementStart/End. */
  aftale: { fra: Date; til: Date | null } | null;
  redigerer: boolean;
  skrive: boolean;
  kontakter: string[];
  kundenavn: string;
  aftaletyper: string[];
}) {
  const perpetual = l.product.licenseModel === "perpetual";
  const aftaleTekst = perpetual ? periode(l.agreementStart, l.agreementEnd) : aftale ? periode(aftale.fra, aftale.til) : null;
  const base = `/kunder/${kundeId}?fane=produkter&linje=${l.id}`;

  if (redigerer && skrive) {
    return (
      <Card>
        <CardHeader title="Licensnøgle & aftale" description="Nøgler og koder står præcis som de indtastes." />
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
                  <div><Label htmlFor="ld-af">Aftale fra</Label><Input id="ld-af" name="agreementStart" type="date" defaultValue={isoDato(l.agreementStart)} /></div>
                  <div><Label htmlFor="ld-at">Aftale til</Label><Input id="ld-at" name="agreementEnd" type="date" defaultValue={isoDato(l.agreementEnd)} /></div>
                </>
              ) : (
                <p className="col-span-2 text-xs text-muted-foreground">Aftaledatoen er abonnementets periode og rettes i licenslinjen ovenfor.</p>
              )}
              <div><Label htmlFor="ld-lf">Lev. aftale fra</Label><Input id="ld-lf" name="supplierStart" type="date" defaultValue={isoDato(l.supplierStart)} /></div>
              <div><Label htmlFor="ld-lt">Lev. aftale til</Label><Input id="ld-lt" name="supplierEnd" type="date" defaultValue={isoDato(l.supplierEnd)} /></div>
              <div className="col-span-2"><Label htmlFor="ld-navn" hint="tom = kundens navn">Navn på abonnent</Label><Input id="ld-navn" name="subscriberName" defaultValue={l.subscriberName ?? ""} placeholder={kundenavn} /></div>
              <div className="col-span-2">
                <Label htmlFor="ld-kp">Kontaktperson</Label>
                <Input id="ld-kp" name="contactPerson" list="ld-kontakter" defaultValue={l.contactPerson ?? ""} />
                <datalist id="ld-kontakter">{kontakter.map((k) => <option key={k} value={k} />)}</datalist>
              </div>
              <div className="col-span-2"><Label htmlFor="ld-nr">Abonnementsnr.</Label><Input id="ld-nr" name="agreementNumber" defaultValue={l.agreementNumber ?? ""} className="font-mono" placeholder="fx PUS_DUS_00000000" /></div>
              <div>
                <Label htmlFor="ld-type">Aftaletype</Label>
                <Input id="ld-type" name="agreementType" list="ld-typer" defaultValue={l.agreementType ?? ""} placeholder="fx PUS" />
                <datalist id="ld-typer">{aftaletyper.map((t) => <option key={t} value={t} />)}</datalist>
              </div>
              <div><Label htmlFor="ld-grp">Aftalegruppe</Label><Input id="ld-grp" name="agreementGroup" type="number" defaultValue={l.agreementGroup ?? ""} /></div>
              <div><Label htmlFor="ld-bp">Bevispris (kr.)</Label><Input id="ld-bp" name="certificatePrice" inputMode="decimal" defaultValue={l.certificatePrice ?? ""} /></div>
              <div><Label htmlFor="ld-fp">Faktureringspris (kr.)</Label><Input id="ld-fp" name="invoicePrice" inputMode="decimal" defaultValue={l.invoicePrice ?? ""} /></div>
              <div><Label htmlFor="ld-ep">Europris (€)</Label><Input id="ld-ep" name="euroPrice" inputMode="decimal" defaultValue={l.euroPrice ?? ""} /></div>
              <div className="flex flex-col justify-end gap-2 pb-1 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" name="inSalesforce" defaultChecked={l.inSalesforce} className="accent-[hsl(var(--primary))]" /> I Salesforce</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="noRenewal" defaultChecked={l.noRenewal} className="accent-[hsl(var(--primary))]" /> Bliver ikke forlænget</label>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Link href={base} scroll={false}><Button size="sm" variant="ghost" type="button">Annullér</Button></Link>
              <Button size="sm" type="submit">Gem</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    );
  }

  const felter: [string, string | null][] = [
    ["Aftale dato", aftaleTekst],
    ["Lev. aftale dato", periode(l.supplierStart, l.supplierEnd)],
    ["Navn på abonnent", l.subscriberName],
    ["Kontaktperson", l.contactPerson],
    ["Abonnementsnr.", l.agreementNumber],
    ["Aftaletype", l.agreementType],
    ["Aftalegruppe", l.agreementGroup == null ? null : String(l.agreementGroup)],
    ["Bevispris", beloeb(l.certificatePrice)],
    ["Faktureringspris", beloeb(l.invoicePrice)],
    ["Europris", beloeb(l.euroPrice, "€")],
  ];
  const tom = !l.licenseKeys && felter.every(([, v]) => !v) && !l.inSalesforce && !l.noRenewal;

  return (
    <Card>
      <CardHeader
        title={<span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-primary" /> Licensnøgle & aftale</span>}
        action={
          skrive ? (
            <Link href={`${base}&rediger=licens`} scroll={false} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              <Pencil className="h-3.5 w-3.5" /> {tom ? "Udfyld" : "Rediger"}
            </Link>
          ) : null
        }
      />
      <CardBody className="flex flex-col gap-4">
        {tom ? (
          <p className="text-sm text-muted-foreground">Ingen licensnøgle eller aftaledata på denne licens endnu.</p>
        ) : (
          <>
            {l.licenseKeys && (
              <div className="rounded-lg border border-border bg-muted/40">
                <div className="flex items-center justify-between px-3 pt-2">
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">Licensnøgle</span>
                  <KopierTekst tekst={l.licenseKeys} />
                </div>
                <pre className="px-3 pb-3 pt-1.5 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-all select-all">{l.licenseKeys}</pre>
              </div>
            )}
            {(l.inSalesforce || l.noRenewal) && (
              <div className="flex flex-wrap gap-2">
                {l.inSalesforce && <Badge variant="info">I Salesforce</Badge>}
                {l.noRenewal && <Badge variant="danger">Bliver ikke forlænget</Badge>}
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {felter.filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="tabular flex items-center gap-2 min-w-0">
                    <span className={k === "Abonnementsnr." ? "font-mono truncate" : "truncate"}>{v}</span>
                    {k === "Abonnementsnr." && v && <KopierTekst tekst={v} label="" />}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </CardBody>
    </Card>
  );
}
