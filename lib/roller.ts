/**
 * Brugerroller og hvad de må.
 *
 * Hele adgangsmodellen står her ét sted. Sider, menuer og server-actions
 * spørger alle via `rettigheder(rolle)` — så ændres en rolle, ændres den overalt.
 *
 * Områder:
 *   salg    — leads, opportunities, ordreliste, fornyelser, tilkøb, produkter,
 *             licenslinjer, aktiviteter og salgsnotater
 *   kunder  — kundekort, stamdata, kontakter, kundestatus, Hot, logbog og filer
 *
 * Teknikdelen (sager, klippekort, tidsregistrering) er fjernet fra CRM'et.
 * Data ligger stadig i databasen. De tidligere roller Tekniker og Tekniker+
 * behandles som Sælger.
 */

export const ROLLER = [
  { key: "superadmin",  label: "Superadministrator", beskrivelse: "Alt — også systemindstillinger: brugere, whitelabel, eksport, demomiljø og database" },
  { key: "admin",       label: "Administrator",      beskrivelse: "Hele salget, kan slette og sætte kunder inaktive · styrer katalog, priser, årsmål, hurtigtekster og dokumenter" },
  { key: "saelger",     label: "Sælger",             beskrivelse: "Hele salget fra lead til ordre: kunder, kontakter, tilbud, fornyelser og tilkøb · kan ikke slette" },
  { key: "intern_salg", label: "Intern salg",        beskrivelse: "Ser alt · behandler ordrer i Intern salg (bestilling, status, licensdata)" },
  { key: "laeser",      label: "Læser",              beskrivelse: "Ser kunder, salg, ordrer og kalender · kan krydse aktiviteter af, men ikke ændre data" },
] as const;

export type Rolle = (typeof ROLLER)[number]["key"];

export type Niveau = "ingen" | "laes" | "skriv";

export type Rettigheder = {
  salg: Niveau;
  kunder: Niveau;
  /** Må oprette leads, salgsnotater og logbogsposter. */
  leads: boolean;
  /** Systemindstillinger: brugere, whitelabel, eksport, demomiljø, database. Kun Superadministrator. */
  indstillinger: boolean;
  /** Forretningsopsætning: katalog og priser, årsmål, hurtigtekster, fornyelsesmail, dokumenter. */
  opsaetning: boolean;
  /** Klar til intern salg: bestilling, status og licensdata på godkendte ordrer. */
  intern: boolean;
  /** Må krydse aktiviteter af (behandle opgaver). Alle roller. */
  opgaver: boolean;
};

/**
 * Tre lag:
 *   læse/behandle  — Læser, Intern salg
 *   salg           — Sælger
 *   administration — Administrator (uden systemindstillinger), Superadministrator (alt)
 */
const MATRIX: Record<Rolle, Rettigheder> = {
  superadmin:  { salg: "skriv", kunder: "skriv", leads: true,  indstillinger: true,  opsaetning: true,  intern: true,  opgaver: true },
  admin:       { salg: "skriv", kunder: "skriv", leads: true,  indstillinger: false, opsaetning: true,  intern: true,  opgaver: true },
  // Sælger kan gennemføre et salg fra ende til anden. Sletning kræver altid administrator.
  saelger:     { salg: "skriv", kunder: "skriv", leads: true,  indstillinger: false, opsaetning: false, intern: false, opgaver: true },
  intern_salg: { salg: "laes",  kunder: "laes",  leads: false, indstillinger: false, opsaetning: false, intern: true,  opgaver: true },
  laeser:      { salg: "laes",  kunder: "laes",  leads: false, indstillinger: false, opsaetning: false, intern: false, opgaver: true },
};

/**
 * Roller der ikke findes længere. Sælger+ havde præcis samme rettigheder som
 * Sælger; Tekniker og Tekniker+ forsvandt med teknikdelen.
 */
const FJERNEDE_ROLLER: Record<string, Rolle> = { saelger_plus: "saelger", tekniker: "saelger", tekniker_plus: "saelger" };

/**
 * Ældre brugere har rollen "bruger" fra før rollemodellen. De havde fuld
 * adgang til alt, så de behandles som Administrator, indtil en
 * superadministrator giver dem en ny rolle.
 */
export function normaliserRolle(rolle: string | null | undefined): Rolle {
  if (rolle && Object.hasOwn(MATRIX, rolle)) return rolle as Rolle;
  if (rolle && rolle in FJERNEDE_ROLLER) return FJERNEDE_ROLLER[rolle];
  return "admin";
}

export function rettigheder(rolle: string | null | undefined): Rettigheder {
  return MATRIX[normaliserRolle(rolle)];
}

export const kanLaese = (n: Niveau) => n !== "ingen";
export const kanSkrive = (n: Niveau) => n === "skriv";

export function tolkRolle(v: FormDataEntryValue | null): Rolle {
  return typeof v === "string" && Object.hasOwn(MATRIX, v) ? (v as Rolle) : "saelger";
}

export function rolleNavn(rolle: string) {
  return ROLLER.find((r) => r.key === normaliserRolle(rolle))?.label ?? rolle;
}
