import { formaterTelefon } from "@/lib/telefon";
import "server-only";
import { db } from "@/lib/db";
import { dokNavn, dokNr, dokumentFilnavn, haendelser, hentAfsender } from "@/lib/dokumenter";
import { gemDokumentIFilboks } from "@/lib/filer";
import { listepris } from "@/lib/katalog";
import { lavSalgsdokument } from "@/lib/pdf";
import { salgsbetingelser } from "@/lib/salgsbetingelser";

/** Bygger tilbuddet/ordrebekræftelsen som PDF ud fra det der er gemt. */
export async function ordrePdf(orderId: string) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { lines: { orderBy: { sortOrder: "asc" } }, company: { select: { accountId: true } } },
  });
  if (!o) return null;

  // Betingelser fra de produkter linjerne hører under — i katalogets rækkefølge
  const pids = [...new Set(o.lines.map((l) => l.productId).filter((x): x is string => !!x))];
  const familier = pids.length
    ? await db.productFamily.findMany({
        where: { products: { some: { id: { in: pids } } } },
        orderBy: { sortOrder: "asc" },
        select: { name: true, commercialTerms: true, generalTerms: true },
      })
    : [];

  const [saelger, kilde] = await Promise.all([
    o.createdBy ? db.user.findUnique({ where: { initials: o.createdBy } }) : null,
    o.sourceOrderId ? db.order.findUnique({ where: { id: o.sourceOrderId }, select: { kind: true, number: true } }) : null,
  ]);

  // Listepriser til rabatnoten: kun linjer der stadig peger på en licens i kataloget
  const priser = pids.length
    ? await db.product.findMany({ where: { id: { in: pids } }, select: { id: true, licenseModel: true, pricePerUserMonth: true, oneTimePrice: true } })
    : [];
  const listeprisFor = new Map(priser.map((p) => [p.id, { model: p.licenseModel, pris: listepris(p) }]));
  // Kun når linjen sælges på produktets egen model: en PUS-fornyelse (månedspris) af en
  // perpetual-licens må ikke sammenlignes med licensens engangspris
  const linjensListepris = (productId: string | null, model: string) => {
    const p = productId ? listeprisFor.get(productId) : undefined;
    return p && p.model === model ? p.pris : null;
  };

  const [afsender, indst] = await Promise.all([
    hentAfsender(o.senderProfileId),
    o.kind === "ordre" ? db.settings.findUnique({ where: { id: "singleton" }, select: { salesTerms: true, salesTermsEnabled: true } }) : null,
  ]);
  const bytes = await lavSalgsdokument({
    kind: o.kind,
    afsender,
    saelger: {
      navn: saelger?.name ?? o.createdBy ?? null,
      mail: saelger?.email ?? null,
      telefon: formaterTelefon(saelger?.phone),
      mobil: formaterTelefon(saelger?.mobile),
    },
    nummer: dokNr(o),
    tilbudsnummer: kilde ? dokNr(kilde) : null,
    dato: o.orderDate,
    gyldigTil: o.validUntil,
    reference: o.reference,
    modtager: { navn: o.recipientName, att: o.recipientAttn, adresse: o.recipientAddress, mail: o.recipientEmail },
    intro: o.intro,
    linjer: o.lines.map((l) => ({
      beskrivelse: l.description,
      detaljer: l.details,
      antal: l.quantity,
      enhedspris: l.unitPrice,
      maaneder: l.months,
      model: l.licenseModel,
      fra: l.periodStart,
      til: l.periodEnd,
      listepris: linjensListepris(l.productId, l.licenseModel),
    })),
    note: o.note,
    betingelser: familier,
    salgsbetingelser: o.kind === "ordre" ? salgsbetingelser(indst, afsender.navn) : null,
  });
  // Produktet: produktnavnene på ordrens licenser, ellers den første linje
  const produkter = pids.length
    ? await db.product.findMany({ where: { id: { in: pids } }, select: { name: true, family: { select: { name: true, sortOrder: true } } } })
    : [];
  const produkt =
    [...new Set(produkter.sort((a, b) => (a.family?.sortOrder ?? 999) - (b.family?.sortOrder ?? 999)).map((p) => p.family?.name ?? p.name))].join(" + ") ||
    o.lines[0]?.description ||
    null;
  const navn = dokumentFilnavn({ id: dokNr(o), kunde: o.recipientName, dato: o.orderDate, initialer: o.createdBy, produkt, haendelse: haendelser(o.lines) });
  return { bytes, navn, ordre: o };
}

export function ordreTotal(lines: { quantity: number; unitPrice: number | null; months: number | null }[]) {
  return lines.reduce((s, l) => s + (l.unitPrice == null ? 0 : l.quantity * l.unitPrice * (l.months ?? 1)), 0);
}

/** Næste ledige nummer i serien (TIL- eller ORD-). Bruges sammen med medLoebenummer. */
export async function naesteOrdrenummer(kind: string) {
  const sidste = await db.order.aggregate({ where: { kind }, _max: { number: true } });
  return (sidste._max.number ?? 0) + 1;
}

/** Gemmer PDF'en i kundens filboks og noterer dokumentet i logbogen. */
export async function arkiverOrdre(orderId: string, initials: string | null) {
  const pdf = await ordrePdf(orderId);
  if (!pdf || !pdf.ordre.companyId) return;
  const attId = await gemDokumentIFilboks(
    pdf.ordre.companyId,
    pdf.navn,
    pdf.bytes,
    pdf.ordre.kind === "tilbud" ? "tilbud" : "ordre",
    initials
  );
  await db.order.update({ where: { id: orderId }, data: { attachmentId: attId } });
  await db.logEntry.create({
    data: {
      companyId: pdf.ordre.companyId,
      kind: "aftale",
      content: `${dokNavn(pdf.ordre.kind)} ${dokNr(pdf.ordre)} udstedt (${pdf.ordre.lines.length} ${pdf.ordre.lines.length === 1 ? "linje" : "linjer"})`,
      author: initials,
    },
  });
}
