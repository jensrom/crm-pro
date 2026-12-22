import "server-only";
import { headers } from "next/headers";
import { db } from "@/lib/db";

/**
 * Fælles sikkerhedsværktøjer: sikkerhedslog, klientens IP, IP-spærring ved
 * login og afvisning af PIN-koder, der er lette at gætte.
 */

export type Haendelse =
  | "login-ok"
  | "login-fejl"
  | "login-spaerret"
  | "ip-spaerret"
  | "pin-nulstillet"
  | "bruger-oprettet"
  | "bruger-aendret"
  | "bruger-slettet"
  | "log-ud-alle"
  | "backup"
  | "eksport"
  | "demo-bygget";

export const HAENDELSE_TEKST: Record<string, string> = {
  "login-ok": "Logget ind",
  "login-fejl": "Forkert login",
  "login-spaerret": "Bruger spærret",
  "ip-spaerret": "IP spærret",
  "pin-nulstillet": "PIN nulstillet",
  "bruger-oprettet": "Bruger oprettet",
  "bruger-aendret": "Bruger ændret",
  "bruger-slettet": "Bruger slettet",
  "log-ud-alle": "Logget ud alle steder",
  backup: "Backup hentet",
  eksport: "Eksport hentet",
  "demo-bygget": "Demomiljø bygget",
};

/** Klientens IP som Vercel giver den. */
export async function klientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0];
    return ip?.trim().slice(0, 64) || null;
  } catch {
    return null;
  }
}

async function brugeragent(): Promise<string | null> {
  try {
    return (await headers()).get("user-agent")?.slice(0, 200) ?? null;
  } catch {
    return null;
  }
}

/** Skriver i sikkerhedsloggen. Må aldrig vælte den handling, der logges. */
export async function logHaendelse(
  type: Haendelse,
  info: { userId?: string | null; initials?: string | null; detail?: string | null } = {}
) {
  try {
    await db.securityEvent.create({
      data: {
        type,
        userId: info.userId ?? null,
        initials: info.initials ?? null,
        detail: info.detail?.slice(0, 300) ?? null,
        ip: await klientIp(),
        userAgent: await brugeragent(),
      },
    });
  } catch {
    /* loggen er best effort */
  }
}

/** Så mange forkerte logins fra samme IP inden for vinduet spærrer IP'en. */
export const IP_MAKS_FEJL = 20;
export const IP_VINDUE_MIN = 15;

/** Har denne IP haft for mange forkerte logins for nylig (på tværs af initialer)? */
export async function ipErSpaerret(ip: string | null): Promise<boolean> {
  if (!ip) return false;
  const fra = new Date(Date.now() - IP_VINDUE_MIN * 60_000);
  const fejl = await db.securityEvent.count({ where: { type: "login-fejl", ip, createdAt: { gte: fra } } });
  return fejl >= IP_MAKS_FEJL;
}

/** Spærretid for n'te spærring i træk: 15 min, 30 min, 1 t … højst 24 t. */
export function spaerreMinutter(spaerringer: number) {
  return Math.min(15 * 2 ** Math.max(0, spaerringer), 24 * 60);
}

/**
 * PIN-koder der gættes først: samme ciffer (1111), lige talrækker op eller ned
 * (1234, 9876), gentagne par (1212) og årstal/datoer er ikke med — kun de
 * mønstre, der står øverst på enhver gætteliste.
 */
export function svagPin(pin: string): boolean {
  if (!/^\d{4,8}$/.test(pin)) return true;
  if (/^(\d)\1+$/.test(pin)) return true;
  const op = "0123456789012345", ned = "9876543210987654";
  if (op.includes(pin) || ned.includes(pin)) return true;
  if (pin.length % 2 === 0 && pin === pin.slice(0, 2).repeat(pin.length / 2)) return true;
  return false;
}
