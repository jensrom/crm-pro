import { kraevOpsaetning } from "@/lib/auth";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { BekraeftSlet } from "@/components/ui/bekraeft-slet";
import { hentLogSkabeloner } from "@/lib/logskabeloner";
import { FLETTEFELTER, STANDARD_EMNE, STANDARD_TEKST, hentFornyelsesmail } from "@/lib/fornyelser";
import { gemFornyelsesmail } from "@/app/actions/fornyelser";
import { gemAarsmaal } from "@/app/actions/indstillinger";
import { hentAarsmaal } from "@/lib/cove";
import { kortBeloeb } from "@/lib/format";
import { flytLogSkabelon, gemLogSkabelon, opretLogSkabelon, sletLogSkabelon } from "@/app/actions/logskabeloner";

export const dynamic = "force-dynamic";

/** Indstillinger → Salg: hurtigteksterne til tilstandsloggen og mailen om fornyelse. */
export default async function SalgsIndstillinger({ searchParams }: { searchParams: Promise<{ gemt?: string }> }) {
  await kraevOpsaetning();
  const [tekster, mail, aar, { gemt }] = await Promise.all([hentLogSkabeloner(false), hentFornyelsesmail(), hentAarsmaal(), searchParams]);
  const erStandard = mail.emne === STANDARD_EMNE && mail.tekst === STANDARD_TEKST;

  return (
    <div className="max-w-3xl flex flex-col gap-5">
      <Card id="aarsmaal" className="scroll-mt-6">
        <CardHeader
          title="Årsmål"
          description={`Målet for den samlede årlige licensværdi. Måleren i højre kolonne viser, hvor langt I er. I dag: ${kortBeloeb(aar.nu)}.`}
        />
        <CardBody>
          <form action={gemAarsmaal} className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <Label htmlFor="maal">Mål i kr. pr. år</Label>
              <Input id="maal" name="maal" inputMode="numeric" defaultValue={aar.maal ? String(Math.round(aar.maal)) : ""} placeholder="fx 2.000.000" />
            </div>
            <Button size="sm" type="submit">Gem</Button>
            {gemt === "aarsmaal" && <p className="text-sm text-success pb-2">Årsmålet er gemt.</p>}
          </form>
          <p className="text-xs text-muted-foreground mt-2">Lad feltet stå tomt for at fjerne målet.</p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Log skrivning"
          description={`Hurtigtekster til loggen under "Kundens tilstand". Et klik sætter teksten ind efter dato og initialer, fx "29/10/26 JPR: Mail sendt". Rækkefølgen her er rækkefølgen på kunden.`}
        />
        <CardBody className="p-0">
          <ul className="divide-y divide-border">
            {tekster.map((t, i) => (
              <li key={t.id} className="px-5 py-2 flex items-center gap-2">
                <div className="flex flex-col">
                  <form action={flytLogSkabelon.bind(null, t.id, -1)}>
                    <button type="submit" disabled={i === 0} aria-label="Flyt op" className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  </form>
                  <form action={flytLogSkabelon.bind(null, t.id, 1)}>
                    <button type="submit" disabled={i === tekster.length - 1} aria-label="Flyt ned" className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  </form>
                </div>
                <form key={t.id} action={gemLogSkabelon.bind(null, t.id)} className="flex-1 flex items-center gap-2">
                  <input type="hidden" name="sortOrder" value={t.sortOrder} />
                  <Input name="tekst" defaultValue={t.tekst} maxLength={120} aria-label="Tekst" className="h-9" />
                  <label className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                    <input type="checkbox" name="isActive" defaultChecked={t.isActive} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" />
                    Vis
                  </label>
                  <Button size="sm" variant="secondary" type="submit">Gem</Button>
                </form>
                <form action={sletLogSkabelon.bind(null, t.id)}>
                  <BekraeftSlet hvad={`hurtigteksten "${t.tekst}"`} className="p-1.5 text-muted-foreground hover:text-danger" />
                </form>
              </li>
            ))}
            {tekster.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Ingen hurtigtekster. Tilføj den første herunder.</li>}
          </ul>
          <form action={opretLogSkabelon} className="px-5 py-4 border-t border-border flex items-center gap-2">
            <Input name="tekst" required maxLength={120} placeholder="Ny hurtigtekst, fx Kontrakt sendt til underskrift" className="h-9" />
            <Button size="sm" type="submit"><Plus className="h-3.5 w-3.5" /> Tilføj</Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Fornyelsesmail"
          description="Mailen der foreslås på fornyelsessagen, når en aftale nærmer sig udløb. Den kan altid rettes til på sagen, før den sendes."
        />
        <CardBody>
          <form action={gemFornyelsesmail} className="flex flex-col gap-3">
            {gemt === "fornyelsesmail" && <p className="text-sm text-success">Fornyelsesmailen er gemt.</p>}
            <div>
              <Label htmlFor="fm-emne">Emne</Label>
              <Input id="fm-emne" name="emne" defaultValue={mail.emne} maxLength={200} />
            </div>
            <div>
              <Label htmlFor="fm-tekst">Tekst</Label>
              <Textarea id="fm-tekst" name="tekst" defaultValue={mail.tekst} maxLength={5000} className="min-h-[300px] leading-relaxed" />
            </div>
            <p className="text-xs text-muted-foreground">
              Flettefelter: {FLETTEFELTER.map((f, i) => (
                <span key={f}>{i > 0 && ", "}<code className="text-foreground">{f}</code></span>
              ))}
            </p>
            <div className="flex items-center gap-2">
              <Button size="sm" type="submit">Gem</Button>
              {!erStandard && <Button size="sm" variant="ghost" type="submit" name="nulstil" value="on">Brug standardteksten</Button>}
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
