import "server-only";
import { db } from "@/lib/db";
import { dokNr } from "@/lib/dokumenter";
import { linjeAarsvaerdi } from "@/lib/pricing";
import { AKTIVE_INTERN } from "@/lib/intern";
import { dagStart } from "@/lib/perioder";

/**
 * Data til Cove-temaets faste dele: højre kolonne (Årsmål og Signaturer),
 * sidebjælkens tællere og kortet med næste aftale. Alt regnes med de samme
 * regler som resten af systemet — årsværdien er lib/licensaftale.ts' regel.
 */

/** Farver til måler og grafer (Cove-paletten). */
export const COVE_FARVER = ["#3B7BFF", "#E56BA8", "#2BB3C0", "#8B7CF0", "#E8A13A", "#3FB968", "#E5484D"];

export async function hentAarsmaal() {
  const [linjer, indst] = await Promise.all([
    db.customerProduct.findMany({
      where: { isActive: true, company: { isActive: true } },
      select: {
        seats: true, unitPriceMonth: true, invoicePrice: true, agreementEnd: true,
        product: { select: { licenseModel: true, pricePerUserMonth: true, family: { select: { name: true, sortOrder: true } } } },
      },
    }),
    db.productFamily.findMany({ where: { isActive: true }, select: { name: true, sortOrder: true, annualTarget: true } }),
  ]);
  const pr = new Map<string, { vaerdi: number; orden: number; maal?: number | null }>();
  // Produkter med et mål vises, også selvom de ikke har solgt endnu
  for (const f of indst) if (f.annualTarget) pr.set(f.name, { vaerdi: 0, orden: f.sortOrder, maal: f.annualTarget });
  for (const l of linjer) {
    const v = linjeAarsvaerdi(l) ?? 0;
    if (v <= 0) continue;
    const navn = l.product.family?.name ?? "Øvrige";
    const f = pr.get(navn) ?? { vaerdi: 0, orden: l.product.family?.sortOrder ?? 999, maal: indst.find((x) => x.name === navn)?.annualTarget ?? null };
    f.vaerdi += v;
    pr.set(navn, f);
  }
  const segmenter = [...pr.entries()]
    .sort((a, b) => b[1].vaerdi - a[1].vaerdi)
    .map(([navn, f], i) => ({ navn, vaerdi: f.vaerdi, maal: f.maal ?? null, farve: COVE_FARVER[i % COVE_FARVER.length] }));
  const nu = segmenter.reduce((s, x) => s + x.vaerdi, 0);
  // Det samlede mål er summen af produkternes mål (Indstillinger → Katalog)
  const sum = segmenter.reduce((s, x) => s + (x.maal ?? 0), 0);
  return { maal: sum > 0 ? sum : null, nu, segmenter };
}
export type Aarsmaal = Awaited<ReturnType<typeof hentAarsmaal>>;

/** Tilbud der venter på kundens accept — Cove kalder dem "Signaturer". */
export async function hentSignaturer() {
  const hvor = { kind: "tilbud", status: "aaben" } as const;
  const [antal, tilbud] = await Promise.all([
    db.order.count({ where: hvor }),
    db.order.findMany({
      where: hvor,
      orderBy: [{ validUntil: "asc" }, { orderDate: "desc" }],
      take: 4,
      select: {
        id: true, kind: true, number: true, orderDate: true, validUntil: true, recipientName: true, recipientEmail: true,
        recipientAttn: true, companyId: true, sentToCustomerAt: true,
      },
    }),
  ]);
  return {
    antal,
    raekker: tilbud.map((t) => ({
      id: t.id,
      nr: dokNr(t),
      kunde: t.recipientName,
      attn: t.recipientAttn,
      mail: t.recipientEmail,
      companyId: t.companyId,
      // Tælleren går fra den dag tilbuddet blev sendt; ikke sendt = null
      sendt: t.sentToCustomerAt?.toISOString() ?? null,
      oprettet: t.orderDate.toISOString(),
      gyldigTil: t.validUntil?.toISOString() ?? null,
    })),
  };
}
export type Signaturer = Awaited<ReturnType<typeof hentSignaturer>>;

/** Sidebjælkens tal og kortet med den næste aftale. */
export async function hentSidebjaelke() {
  const idag = dagStart(new Date());
  idag.setHours(0, 0, 0, 0);
  const [forfaldne, intern, naeste] = await Promise.all([
    db.activity.count({ where: { completedAt: null, dueDate: { lt: idag } } }),
    db.order.count({ where: { internStatus: { in: AKTIVE_INTERN } } }),
    db.activity.findFirst({
      where: { completedAt: null, dueDate: { gte: idag } },
      orderBy: { dueDate: "asc" },
      select: { id: true, subject: true, type: true, dueDate: true, company: { select: { name: true } } },
    }),
  ]);
  return {
    forfaldne,
    intern,
    naeste: naeste
      ? { emne: naeste.subject, type: naeste.type, kunde: naeste.company?.name ?? null, dato: naeste.dueDate!.toISOString() }
      : null,
  };
}
export type Sidebjaelke = Awaited<ReturnType<typeof hentSidebjaelke>>;
