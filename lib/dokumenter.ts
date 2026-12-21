import { formaterTelefon } from "@/lib/telefon";
import "server-only";
import { db } from "@/lib/db";
import { aftalePeriode } from "@/lib/perioder";

export const subNr = (n: number | null | undefined) => (n == null ? "SUB-?????" : `SUB-${String(n).padStart(5, "0")}`);
/** SUB-nøglen en licenslinje hører under (kontrakten), ellers linjens gamle nummer. */
export const noegleNr = (l: { subNumber: number | null; contract?: { subNumber: number } | null }) =>
  subNr(l.contract?.subNumber ?? l.subNumber);
/** Antal frie tekstlinjer på en ny ordrebekræftelse. */
export const ANTAL_FRIE_LINJER = 3;

export const ordreNr = (n: number) => `ORD-${String(n).padStart(5, "0")}`;
export const tilbudNr = (n: number) => `TIL-${String(n).padStart(5, "0")}`;
/** Nummeret på et tilbud eller en ordrebekræftelse */
export const dokNr = (o: { kind: string; number: number }) => (o.kind === "tilbud" ? tilbudNr(o.number) : ordreNr(o.number));
export const dokNavn = (kind: string) => (kind === "tilbud" ? "Tilbud" : "Ordrebekræftelse");

/**
 * Licensperioden på beviset: den aftaleperiode der dækker i dag (startdato +
 * aftaleperiode, eller udløbsdatoen hvis den er sat). Perpetual har ingen slutdato.
 */
export function foreslaaPeriode(
  linje: { startDate: Date; endDate: Date | null; termMonths?: number | null },
  licenseModel: string | null | undefined,
  nu = new Date()
): { fra: Date; til: Date | null } {
  if (licenseModel === "perpetual") return { fra: linje.startDate, til: linje.endDate };
  return aftalePeriode(linje, nu);
}

/** yyyy-mm-dd i lokal tid — til <input type="date">. */
export function isoDato(d: Date | null | undefined) {
  if (!d) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "2026-10-05" → Date (lokal middag, så tidszoner ikke flytter dagen). */
export function fraIsoDato(s: string | null | undefined): Date | null {
  const m = s?.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type Afsender = {
  navn: string;
  afdeling: string | null;
  cvr: string | null;
  adresse: string | null;
  postby: string | null;
  land: string | null;
  mail: string | null;
  telefon: string | null;
  web: string | null;
  bank: string | null;
  betaling: string | null;
  moms: number;
  bevisTekst: string | null;
  ordreTekst: string | null;
  logo: string | null;
};

/** Profilen der gælder: den valgte, ellers standardprofilen, ellers ingen. */
async function findProfil(profilId: string | null | undefined) {
  if (profilId) {
    const p = await db.senderProfile.findUnique({ where: { id: profilId } });
    if (p) return p;
  }
  return db.senderProfile.findFirst({ where: { isDefault: true, isActive: true } });
}

/** Brugerens afdeling, ellers standardprofilen. Bruges som forvalg på nye dokumenter. */
export async function brugerensProfilId(brugerId: string) {
  const u = await db.user.findUnique({ where: { id: brugerId }, select: { senderProfileId: true } });
  if (u?.senderProfileId) return u.senderProfileId;
  const std = await db.senderProfile.findFirst({ where: { isDefault: true, isActive: true }, select: { id: true } });
  return std?.id ?? null;
}

/**
 * Afsender til dokumenterne. Afsenderprofilen (afdelingen) vinder; felter den
 * ikke udfylder, kommer fra de fælles oplysninger under Indstillinger → Dokumenter.
 */
export async function hentAfsender(profilId?: string | null): Promise<Afsender> {
  const [s, p] = await Promise.all([db.settings.findUnique({ where: { id: "singleton" } }), findProfil(profilId)]);
  return {
    navn: p?.companyName ?? s?.docCompanyName ?? "Afsender ikke udfyldt",
    afdeling: p?.department ?? s?.docDepartment ?? null,
    cvr: p?.cvr ?? s?.docCvr ?? null,
    adresse: p?.address ?? s?.docAddress ?? null,
    postby: p?.zipCity ?? s?.docZipCity ?? null,
    land: p?.country ?? s?.docCountry ?? null,
    mail: p?.email ?? s?.docEmail ?? null,
    telefon: formaterTelefon(p?.phone ?? s?.docPhone),
    web: p?.website ?? s?.docWebsite ?? null,
    bank: p?.bankInfo ?? s?.docBankInfo ?? null,
    betaling: s?.docPaymentTerms ?? null,
    moms: s?.docVatRate ?? 25,
    bevisTekst: s?.docCertText ?? null,
    ordreTekst: s?.docOrderText ?? null,
    logo: s?.brandLogo ?? null,
  };
}

/** Filnavn uden tegn Windows ikke kan lide. */
export function filnavn(...dele: string[]) {
  return dele
    .join("_")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 120) + ".pdf";
}

/** Hændelsen bag en ordrelinje, som den står i filnavne og på dokumenter. */
export function haendelse(lineKind: string, licenseModel?: string | null) {
  if (lineKind === "fornyelse") return "Fornyelse";
  if (lineKind === "tilkoeb") return "Tilkøb";
  if (lineKind === "opgradering") return "Opgradering";
  if (lineKind === "fri") return "Øvrigt";
  return licenseModel === "fee" ? "Ydelse" : "Ny licens";
}

/** "Fornyelse + Tilkøb" — hver hændelse én gang, i linjernes rækkefølge. */
export const haendelser = (linjer: { lineKind: string; licenseModel?: string | null }[]) =>
  [...new Set(linjer.map((l) => haendelse(l.lineKind, l.licenseModel)))].join(" + ");

/** 30-10-26 i dansk tid, uanset serverens tidszone. */
function kortDato(d: Date) {
  const del = new Intl.DateTimeFormat("da-DK", { timeZone: "Europe/Copenhagen", day: "2-digit", month: "2-digit", year: "2-digit" }).formatToParts(d);
  const v = (t: string) => del.find((x) => x.type === t)?.value ?? "";
  return `${v("day")}-${v("month")}-${v("year")}`;
}

/**
 * Filnavnet på alle dokumenter:
 *   "ORD-00016 - Tórshavn Havn P∕F - 30-10-26 - JPR - Idus Online - Fornyelse + Tilkøb.pdf"
 *   id (ordre, tilbud, SUB-nøgle …) · kundenavn · udstedelsesdato · initialer · produkt · hændelse(r)
 * Tomme dele udelades. "/" (fx P/F, I/S) kan ikke stå i et filnavn og skrives
 * som det ens udseende "∕"; øvrige tegn Windows ikke tillader fjernes.
 */
export function dokumentFilnavn(d: { id: string; kunde?: string | null; dato: Date; initialer?: string | null; produkt?: string | null; haendelse?: string | null }) {
  const navn = [d.id, d.kunde, kortDato(d.dato), d.initialer, d.produkt, d.haendelse]
    .map((x) => (x ?? "").replace(/\//g, "\u2215").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" - ");
  return `${navn.slice(0, 150).trim()}.pdf`;
}
