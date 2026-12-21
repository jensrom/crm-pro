/**
 * Udseende pr. bruger.
 *
 *   cove   — mørkt, varmt glas der svæver over en sløret stue (standard)
 *   lys    — det nordiske glas-design i lys udgave
 *   moerk  — det nordiske glas-design i mørk udgave
 *
 * Temaet gemmes på brugeren (følger med på alle enheder) og i en cookie, så
 * rodlayoutet kan sætte den rigtige klasse på <html> før siden tegnes — ingen
 * blink i det forkerte tema. Cove-visningsvalgene (bue, bevægelse, sidebjælke,
 * fokus) gælder kun den enkelte enhed og ligger i deres egen cookie.
 */

export const TEMAER = [
  { key: "cove", label: "Cove", beskrivelse: "Mørkt, varmt glas der svæver over en sløret stue" },
  { key: "lys", label: "Nordisk lys", beskrivelse: "Lyst, blankt glas med bløde farver" },
  { key: "moerk", label: "Nordisk mørk", beskrivelse: "Det nordiske design i mørk grafit" },
] as const;
export type Tema = (typeof TEMAER)[number]["key"];

export const TEMA_KIKS = "crmpro-tema";
export const COVE_KIKS = "crmpro-cove";

/** Cove er det eneste udseende — alle får samme brugerflade. De gamle valg ignoreres. */
export const gyldigtTema = (_v?: string | null): Tema => "cove";

/** Klasser på <html> for et tema. Cove bygger videre på de mørke farver. */
export const temaKlasser = (t: Tema) => (t === "cove" ? "dark cove" : t === "moerk" ? "dark" : "");

export type CoveValg = {
  /** Hvor meget sidepanelerne buer: flad | buet | dyb */
  bue: "flad" | "buet" | "dyb";
  /** fuld | reduceret — reduceret beholder fade, men fjerner dybdebevægelser */
  bevaegelse: "fuld" | "reduceret";
  /** tekst | ikoner — sidebjælken foldet ind til en smal ikonkolonne */
  sidebjaelke: "tekst" | "ikoner";
  /** Fokus: sidebjælke og højre kolonne skjules, midterpanelet får hele bredden */
  fokus: boolean;
};

export const STANDARD_COVE: CoveValg = { bue: "buet", bevaegelse: "fuld", sidebjaelke: "tekst", fokus: false };

export function laesCoveValg(raa: string | undefined): CoveValg {
  try {
    const v = raa ? JSON.parse(decodeURIComponent(raa)) : {};
    return {
      bue: v.bue === "flad" || v.bue === "dyb" ? v.bue : "buet",
      bevaegelse: v.bevaegelse === "reduceret" ? "reduceret" : "fuld",
      sidebjaelke: v.sidebjaelke === "ikoner" ? "ikoner" : "tekst",
      fokus: v.fokus === true,
    };
  } catch {
    return STANDARD_COVE;
  }
}
