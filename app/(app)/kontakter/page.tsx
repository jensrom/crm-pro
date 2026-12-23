import { formaterTelefon } from "@/lib/telefon";
import { OpretDialog } from "@/components/ui/opret-dialog";
import { NyKontaktFormular } from "@/components/kontakter/NyKontaktFormular";
import { db } from "@/lib/db";
import { kraevBruger } from "@/lib/auth";
import { kanSkrive } from "@/lib/roller";
import { BESLUTNINGSROLLER, label } from "@/lib/labels";
import { kundeNr } from "@/lib/kundenr";
import { KontaktSoeg, type SoegKontakt } from "@/components/kontakter/KontaktSoeg";

export const dynamic = "force-dynamic";

/** Kontakter: tom til der søges. Søgningen matcher både personer og kunder og grupperer pr. kunde. */
export default async function KontakterSide({ searchParams }: { searchParams: Promise<{ q?: string; kunde?: string; fejl?: string }> }) {
  const { q, kunde, fejl } = await searchParams;
  const mig = await kraevBruger();
  const kunder = kanSkrive(mig.ret.kunder)
    ? await db.company.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
    : [];
  const kontakter = await db.contact.findMany({
    where: { isActive: true },
    include: { company: { select: { id: true, name: true, department: true, customerNumber: true, city: true } } },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
  });

  const data: SoegKontakt[] = kontakter.map((c) => ({
    id: c.id,
    navn: `${c.firstName} ${c.lastName}`.trim(),
    titel: c.title,
    rolle: c.decisionRole ? label(BESLUTNINGSROLLER, c.decisionRole) : null,
    email: c.email,
    telefon: formaterTelefon(c.phone),
    primaer: c.isPrimary,
    kunde: c.company
      ? { id: c.company.id, navn: c.company.name, afdeling: c.company.department, nummer: kundeNr(c.company.customerNumber), by: c.company.city }
      : null,
  }));

  return (
    <div className="max-w-[1200px] flex flex-col gap-5">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Søg på en person eller en kunde. Et kundenavn viser alle kundens kontakter; et personnavn viser personen under hver kunde, hvor navnet findes.
      </p>
      <KontaktSoeg
        kontakter={data}
        start={q ?? ""}
        handling={
          kanSkrive(mig.ret.kunder) && (
            <OpretDialog id="ny-kontakt" knap="Ny kontakt" titel="Ny kontakt" beskrivelse="Kunde og fornavn er påkrævet. Findes kunden ikke, kan du oprette den herfra." aabenFraStart={!!kunde || !!fejl}>
              <NyKontaktFormular kunder={kunder} valgt={kunde} fejl={!!fejl} retur="/kontakter" />
            </OpretDialog>
          )
        }
      />
    </div>
  );
}
