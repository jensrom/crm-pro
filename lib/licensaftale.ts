/**
 * LICENSAFTALEN — én sandhed for periode, udløb og pris på en licenslinje.
 *
 * Princippet: et tomt felt betyder "følger systemet", et udfyldt felt er en
 * bevidst afvigelse. Så kan ingen værdi stå med en forældet kopi.
 *
 *   Aftale dato        abonnement: linjens periode (startDate/endDate/termMonths)
 *                      perpetual:  agreementStart/agreementEnd (fx PUS) — ingen dato = ingen løbende aftale
 *   Lev. aftale dato   supplierStart/End, ellers = aftale dato. Nulstilles ved fornyelse.
 *   Faktureringspris   invoicePrice, ellers antal × pris pr. bruger/md. × 12
 *   Bevispris          certificatePrice, ellers = faktureringspris
 *
 * Ren logik uden databasekald — bruges af kundesiden, fornyelser og ordrer.
 */
import { aftalePeriode, aftaleUdloeb, dagStart } from "@/lib/perioder";

/** Det prisberegningen skal bruge. */
export type PrisLinje = {
  seats: number;
  unitPriceMonth: number | null;
  invoicePrice?: number | null;
  certificatePrice?: number | null;
  agreementEnd?: Date | null;
  product: { licenseModel: string; pricePerUserMonth?: number | null };
};

export type AftaleLinje = PrisLinje & {
  startDate: Date;
  endDate: Date | null;
  termMonths: number;
  isActive?: boolean;
  agreementStart?: Date | null;
  agreementEnd?: Date | null;
  supplierStart?: Date | null;
  supplierEnd?: Date | null;
};

export const erPerpetual = (l: { product: { licenseModel: string } }) => l.product.licenseModel === "perpetual";
const erAbonnement = (l: { product: { licenseModel: string } }) => l.product.licenseModel !== "perpetual" && l.product.licenseModel !== "fee";

/** Har linjen en løbende aftale, der udløber og skal fornyes? Abonnementer altid; perpetual når der er en aftaledato (fx PUS). */
export function harLoebendeAftale(l: AftaleLinje) {
  if (l.isActive === false) return false;
  return erAbonnement(l) || (erPerpetual(l) && !!l.agreementEnd);
}

/** Aftalens nuværende periode. null = ingen løbende aftale (fx perpetual uden PUS). */
export function aftaleperiode(l: AftaleLinje, nu = new Date()): { fra: Date | null; til: Date } | null {
  if (erAbonnement(l)) return aftalePeriode(l, nu);
  if (erPerpetual(l) && l.agreementEnd) return { fra: l.agreementStart ? dagStart(l.agreementStart) : null, til: dagStart(l.agreementEnd) };
  return null;
}

/** Linjens udløb. null = ingen løbende aftale. */
export function linjeUdloeb(l: AftaleLinje, nu = new Date()): Date | null {
  if (erAbonnement(l)) return aftaleUdloeb(l, nu);
  return erPerpetual(l) && l.agreementEnd ? dagStart(l.agreementEnd) : null;
}

/** Leverandøraftalens periode: egen dato, hvis den er sat — ellers følger den kundens aftale. */
export function leverandoerPeriode(l: AftaleLinje, nu = new Date()) {
  if (l.supplierStart || l.supplierEnd) return { fra: l.supplierStart ?? null, til: l.supplierEnd ?? null, egen: true };
  const p = aftaleperiode(l, nu);
  return p ? { fra: p.fra, til: p.til, egen: false } : null;
}

/** Pris pr. bruger pr. måned: aftalt pris, ellers listeprisen (kun abonnementer har en månedlig listepris). */
export function maanedspris(l: PrisLinje) {
  return l.unitPriceMonth ?? (erAbonnement(l) ? l.product.pricePerUserMonth ?? null : null);
}

/** Beregnet årspris ud fra antal og pris — uden manuel overskrivning. */
export function beregnetAarspris(l: PrisLinje) {
  const p = maanedspris(l);
  return p == null ? null : Math.round(l.seats * p * 12 * 100) / 100;
}

/** Faktureringspris pr. år: manuel, ellers beregnet. */
export function faktureringspris(l: PrisLinje) {
  return l.invoicePrice ?? beregnetAarspris(l);
}

/** Pris på licens-/PUS-beviset: manuel, ellers = faktureringsprisen. */
export function bevispris(l: PrisLinje) {
  return l.certificatePrice ?? faktureringspris(l);
}

/**
 * Den løbende årsværdi: abonnementer og perpetual med en aftale (fx PUS) bidrager
 * med faktureringsprisen; en perpetual uden aftale er købt én gang og tæller 0.
 * null = linjen mangler pris.
 */
export function loebendeAarsvaerdi(l: PrisLinje) {
  if (erPerpetual(l) && !l.agreementEnd) return 0;
  if (l.product.licenseModel === "fee") return 0;
  return faktureringspris(l);
}

/**
 * Prisen pr. bruger pr. måned på en fornyelsesordre, så ordren giver præcis
 * faktureringsprisen: årspris / 12 / antal.
 */
export function fornyelsesMaanedspris(l: PrisLinje) {
  const aar = faktureringspris(l);
  if (aar == null) return null;
  if (l.invoicePrice == null) return maanedspris(l);
  // Ikke afrundet: antal × pris × måneder skal give præcis faktureringsprisen (PDF'en viser prisen med 2 decimaler)
  return l.seats > 0 ? aar / 12 / l.seats : null;
}
