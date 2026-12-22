import Link from "next/link";
import { AlertTriangle, ArrowLeft, UserPlus } from "lucide-react";
import { kraevSuperAdmin } from "@/lib/auth";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { db } from "@/lib/db";
import { ROLLER } from "@/lib/roller";
import { sikrAfdelinger } from "@/lib/afdelinger";
import { opretBruger } from "@/app/actions/auth";

export const dynamic = "force-dynamic";

const FEJL: Record<string, string> = {
  mangler: "Initialer, navn og PIN skal udfyldes.",
  pin: "PIN skal være 4–8 cifre.",
  "svag-pin": "Den PIN er for let at gætte (fx 1111, 1234, 9876 eller 1212). Vælg en anden — gerne 6 cifre.",
  initialer: "De initialer er allerede i brug.",
};

/** Indstillinger → Brugere → Tilføj bruger */
export default async function NyBruger({ searchParams }: { searchParams: Promise<{ fejl?: string }> }) {
  await kraevSuperAdmin();
  const { fejl } = await searchParams;
  try { await sikrAfdelinger(); } catch { /* må ikke vælte siden */ }
  const profiler = await db.senderProfile.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, isDefault: true },
  });
  const standard = profiler.find((p) => p.isDefault);

  return (
    <div className="max-w-2xl flex flex-col gap-4">
      <Link href="/indstillinger/brugere" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground w-fit">
        <ArrowLeft className="h-3.5 w-3.5" /> Brugere
      </Link>

      {fejl && FEJL[fejl] && (
        <Card className="border-danger/40 bg-danger/[0.06]">
          <CardBody className="text-sm flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-danger mt-0.5 shrink-0" />
            {FEJL[fejl]}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Tilføj bruger" description="Initialer og PIN er login. Resten står på tilbud, ordrer og i systemet." />
        <CardBody>
          <form action={opretBruger} className="grid sm:grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <Label htmlFor="ninitials">Initialer</Label>
              <Input id="ninitials" name="initials" required maxLength={8} placeholder="fx ABC" autoFocus className="uppercase tracking-widest" />
            </div>
            <div>
              <Label htmlFor="npin">PIN (4–8 cifre)</Label>
              <Input id="npin" name="pin" type="password" inputMode="numeric" autoComplete="new-password" required placeholder="gerne 6 cifre" />
            </div>
            <div className="sm:col-span-2"><Label htmlFor="nname">Navn</Label><Input id="nname" name="name" required /></div>
            <div>
              <Label htmlFor="nrole">Rolle</Label>
              <Select id="nrole" name="role" defaultValue="saelger">
                {ROLLER.map((r) => <option key={r.key} value={r.key}>{r.label} — {r.beskrivelse}</option>)}
              </Select>
            </div>
            <div>
              <Label htmlFor="nafd">Afdeling (afsender på tilbud og ordrer)</Label>
              <Select id="nafd" name="senderProfileId" defaultValue="">
                <option value="">{standard ? `Standard (${standard.name})` : "Ingen — fælles oplysninger"}</option>
                {profiler.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div><Label htmlFor="ntitle">Stilling</Label><Input id="ntitle" name="title" /></div>
            <div><Label htmlFor="nemail">Mail</Label><Input id="nemail" name="email" type="email" /></div>
            <div><Label htmlFor="nphone">Tlf. direkte</Label><Input id="nphone" name="phone" /></div>
            <div><Label htmlFor="nmobile">Tlf. mobil</Label><Input id="nmobile" name="mobile" /></div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
              <Link href="/indstillinger/brugere"><Button variant="secondary" type="button">Fortryd</Button></Link>
              <Button type="submit"><UserPlus className="h-3.5 w-3.5" /> Opret bruger</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
