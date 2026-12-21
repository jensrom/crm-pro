import "server-only";
import { db } from "@/lib/db";
import { AKTIVE_INTERN } from "@/lib/intern";

/**
 * Aktive og inaktive kunder.
 *
 * En kunde foreslås sat inaktiv, når den er aktiv og samtidig:
 *   · ikke har én eneste aktiv produktlinje (og dermed ingen aktiv kontrakt)
 *   · ikke har et åbent tilbud eller en ordre i gang hos intern salg
 *   · har været i systemet i mindst 14 dage — en helt ny kunde har sjældent
 *     fået sine produkter endnu
 *   · ikke allerede er "beholdt aktiv" af en admin
 *
 * Systemet sætter aldrig selv en kunde inaktiv; det spørger en admin. Den anden
 * vej sker af sig selv: ny ordre, kontrakt eller produkt gør kunden aktiv igen
 * (se lib/db.ts).
 */
export const NY_KUNDE_DAGE = 14;

export type InaktivForslag = { id: string; navn: string; afdeling: string | null };

export async function hentInaktivForslag(): Promise<InaktivForslag[]> {
  const graense = new Date(Date.now() - NY_KUNDE_DAGE * 864e5);
  const kunder = await db.company.findMany({
    where: {
      isActive: true,
      inactiveAskDismissedAt: null,
      createdAt: { lt: graense },
      customerProducts: { none: { isActive: true } },
      orders: { none: { OR: [{ kind: "tilbud", status: "aaben" }, { internStatus: { in: AKTIVE_INTERN } }] } },
    },
    select: { id: true, name: true, department: true },
    orderBy: { name: "asc" },
  });
  return kunder.map((k) => ({ id: k.id, navn: k.name, afdeling: k.department }));
}
