import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { KundeVaelgerMedNy } from "@/components/salg/KundeVaelgerMedNy";
import { BESLUTNINGSROLLER } from "@/lib/labels";
import { opretKontaktMedKunde } from "@/app/actions/kunder";

/** Formularen til en ny kontakt — bruges i pop-op'en på Kontakter og på /kontakter/ny. */
export function NyKontaktFormular({ kunder, valgt, fejl, retur }: { kunder: { id: string; name: string }[]; valgt?: string; fejl?: boolean; retur: string }) {
  return (
    <form action={opretKontaktMedKunde} className="grid sm:grid-cols-2 gap-4">
      {fejl && <p className="sm:col-span-2 text-sm text-danger">Vælg en kunde og skriv et fornavn.</p>}
      <div className="sm:col-span-2">
        <Label htmlFor="nk-kunde">Kunde</Label>
        <KundeVaelgerMedNy id="nk-kunde" kunder={kunder} valgt={valgt} retur={retur} kanOprette />
      </div>
      <div><Label htmlFor="nk-fn">Fornavn</Label><Input id="nk-fn" name="firstName" required autoComplete="off" /></div>
      <div><Label htmlFor="nk-en">Efternavn</Label><Input id="nk-en" name="lastName" autoComplete="off" /></div>
      <div className="sm:col-span-2"><Label htmlFor="nk-m">Mail</Label><Input id="nk-m" name="email" type="email" autoComplete="off" /></div>
      <div><Label htmlFor="nk-t" hint="formateres selv">Telefon</Label><Input id="nk-t" name="phone" inputMode="tel" autoComplete="off" /></div>
      <div><Label htmlFor="nk-s">Stilling</Label><Input id="nk-s" name="title" autoComplete="off" /></div>
      <div className="sm:col-span-2">
        <Label htmlFor="nk-r">Rolle i beslutningen</Label>
        <Select id="nk-r" name="decisionRole" defaultValue="">
          {BESLUTNINGSROLLER.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
        </Select>
      </div>
      <div className="sm:col-span-2 flex justify-end gap-2">
        <Button type="submit">Opret kontakt</Button>
      </div>
    </form>
  );
}
