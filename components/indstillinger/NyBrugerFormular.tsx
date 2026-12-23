import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { ROLLER } from "@/lib/roller";
import { opretBruger } from "@/app/actions/auth";

/** Formularen til en ny bruger — vises i pop-op'en på Indstillinger → Brugere. */
export function NyBrugerFormular({ profiler, fejl }: { profiler: { id: string; name: string; isDefault: boolean }[]; fejl?: string | null }) {
  const standard = profiler.find((p) => p.isDefault);
  return (
    <>
      {fejl && <p className="mb-3 text-sm text-danger">{fejl}</p>}
      <form action={opretBruger} className="grid sm:grid-cols-2 gap-x-4 gap-y-3">
          <div>
            <Label htmlFor="ninitials">Initialer</Label>
            <Input id="ninitials" name="initials" required maxLength={8} placeholder="fx ABC" className="uppercase tracking-widest" />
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
            <Button type="submit"><UserPlus className="h-3.5 w-3.5" /> Opret bruger</Button>
          </div>
        </form>
    </>
  );
}
