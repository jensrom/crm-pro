/**
 * Telefonnumre i ét ens format, uanset hvordan de er skrevet ind.
 *
 *   56453423 · 5645 3423 · 56-45-34-23 · +45 56453423 · 004556453423  →  56 45 34 23
 *   123456 · +298 123456 · 00298 12 34 56                              →  +298 12 34 56
 *
 * Danske numre (8 cifre) vises uden +45, fordi næsten alle kunder er danske.
 * Færøske numre (6 cifre) får altid +298 foran, så de ikke forveksles.
 * Andre udenlandske numre beholder deres egen gruppering. Tekst der ikke er
 * et nummer (fx "se mail"), bliver stående som den er.
 */
export function formaterTelefon(raa: string | null | undefined): string | null {
  if (raa == null) return null;
  const s = raa.trim();
  if (!s) return null;
  const plus = /^(\+|00)/.test(s);
  let cifre = s.replace(/\D/g, "");
  if (s.startsWith("00")) cifre = cifre.slice(2);
  if (cifre.length < 6 || cifre.length > 15) return s.replace(/\s+/g, " ");

  const par = (c: string) => c.match(/.{1,2}/g)!.join(" ");

  // Danmark: 8 cifre, evt. med 45 foran
  if (cifre.length === 8 && !plus) return par(cifre);
  if (cifre.length === 10 && cifre.startsWith("45")) return par(cifre.slice(2));
  // Færøerne: 6 cifre, evt. med 298 foran
  if (cifre.length === 6 && !plus) return `+298 ${par(cifre)}`;
  if (cifre.length === 9 && cifre.startsWith("298")) return `+298 ${par(cifre.slice(3))}`;
  // Andre lande: som skrevet, men med + i stedet for 00 og enkelte mellemrum
  return s.replace(/^00/, "+").replace(/[^\d+ ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Til tel:-links: kun cifre og et evt. + foran. */
export function telefonLink(raa: string | null | undefined): string {
  const f = formaterTelefon(raa) ?? "";
  return f.replace(/[^\d+]/g, "");
}
