/**
 * Priser og budget.
 *
 * Ét princip: budget regnes UDELUKKENDE på de licenser kunden faktisk har.
 * Antal ansatte og omsætning indgår aldrig i en pris eller et scope — det er
 * baggrundsviden om virksomhedens størrelse, ikke et beregningsgrundlag.
 */
import { loebendeAarsvaerdi } from "@/lib/licensaftale";

export const PAKKER = [
  { tier: "small",  navn: "Small",  pris: 330, sortOrder: 1 },
  { tier: "medium", navn: "Medium", pris: 550, sortOrder: 2 },
  { tier: "large",  navn: "Large",  pris: 695, sortOrder: 3 },
] as const;

export type PakkeInfo = { pricePerUserMonth: number | null; licenseModel?: string | null } | null | undefined;

/** Prisen der gælder for en kundes linje: aftalt pris slår pakkens listepris. */
export function gaeldendeMaanedspris(
  unitPriceMonth: number | null | undefined,
  produkt: PakkeInfo
): number | null {
  // Perpetual-licenser er købt én gang og har ingen løbende månedspris.
  if (produkt?.licenseModel === "perpetual") return 0;
  if (unitPriceMonth != null) return unitPriceMonth;
  return produkt?.pricePerUserMonth ?? null;
}

export function aarsvaerdi(seats: number, maanedspris: number | null) {
  return maanedspris == null ? null : seats * maanedspris * 12;
}

type PrisLinjeLøs = {
  seats: number;
  unitPriceMonth: number | null;
  invoicePrice?: number | null;
  agreementEnd?: Date | null;
  product: PakkeInfo;
};

/** Én linjes løbende årsværdi — samme regel som fornyelser og ordrer (lib/licensaftale.ts). */
export function linjeAarsvaerdi(l: PrisLinjeLøs) {
  return loebendeAarsvaerdi({
    ...l,
    product: { licenseModel: l.product?.licenseModel ?? "sub", pricePerUserMonth: l.product?.pricePerUserMonth ?? null },
  });
}

/** Summerer årsværdien af en række pakkelinjer. Linjer uden pris tælles som 0. */
export function samletAarsvaerdi(linjer: PrisLinjeLøs[]) {
  return linjer.reduce((sum, l) => sum + (linjeAarsvaerdi(l) ?? 0), 0);
}

/** Hvor mange linjer mangler en pris — så tallet ikke læses som fuldstændigt. */
export function linjerUdenPris(linjer: PrisLinjeLøs[]) {
  return linjer.filter((l) => linjeAarsvaerdi(l) == null).length;
}
