import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { KundeVaelgerMedNy } from "@/components/salg/KundeVaelgerMedNy";
import { db } from "@/lib/db";
import { kraevBruger } from "@/lib/auth";
import { kanSkrive } from "@/lib/roller";
import { BESLUTNINGSROLLER } from "@/lib/labels";
import { opretKontaktMedKunde } from "@/app/actions/kunder";

export const dynamic = "force-dynamic";

/** Ny kontakt fra Kontakter-siden. Findes kunden ikke, kan den oprettes herfra og vælges automatisk bagefter. */
export default async function NyKontakt({ searchParams }: { searchParams: Promise<{ kunde?: string; fejl?: string }> }) {
  const { kunde, fejl } = await searchParams;
  const mig = await kraevBruger();
  if (!kanSkrive(mig.ret.kunder)) redirect("/kontakter");
  const kunder = await db.company.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });

  return (
    <div className="max-w-2xl flex flex-col gap-5">
      <Link href="/kontakter" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Kontakter
      </Link>
      <Card>
        <CardHeader title="Ny kontakt" description="Kunde og fornavn er påkrævet." />
        <CardBody>
          <form action={opretKontaktMedKunde} className="grid sm:grid-cols-2 gap-4">
            {fejl && <p className="sm:col-span-2 text-sm text-danger">Vælg en kunde og skriv et fornavn.</p>}
            <div className="sm:col-span-2">
              <Label htmlFor="nk-kunde">Kunde</Label>
              <KundeVaelgerMedNy id="nk-kunde" kunder={kunder} valgt={kunde} retur="/kontakter/ny" kanOprette />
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
              <Link href="/kontakter"><Button type="button" variant="secondary">Fortryd</Button></Link>
              <Button type="submit">Opret kontakt</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
