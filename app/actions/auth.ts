"use server";

import { formaterTelefon } from "@/lib/telefon";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { hashPin, kraevSuperAdmin, ryddSession, saetSession, tjekPin, tjekPinUdenBruger } from "@/lib/auth";
import { ipErSpaerret, klientIp, logHaendelse, spaerreMinutter, svagPin } from "@/lib/sikkerhed";
import { tolkRolle } from "@/lib/roller";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tekst } from "@/lib/formular";
import { TEMA_KIKS, gyldigtTema } from "@/lib/tema";


const PIN_MOENSTER = /^\d{4,8}$/;

/** Efter så mange forkerte PIN-forsøg i træk spærres brugeren — 15 min første gang, derefter dobbelt så længe hver gang (højst 24 t). */
const MAKS_FORSOEG = 5;

/**
 * Førstegangsopsætningen er åben, så længe der ingen brugere er. På internettet
 * kræver den derfor koden fra miljøvariablen OPSAETNINGSKODE — uden den er
 * opsætningen lukket i produktion.
 */
function opsaetningskodeOk(kode: string | null) {
  if (process.env.NODE_ENV !== "production") return true;
  const rigtig = process.env.OPSAETNINGSKODE?.trim();
  return !!rigtig && rigtig.length >= 8 && kode === rigtig;
}

export async function logInd(formData: FormData) {
  const initialer = tekst(formData.get("initials"))?.toUpperCase().slice(0, 12);
  const pin = tekst(formData.get("pin"))?.slice(0, 16);
  if (!initialer || !pin) redirect("/login?fejl=mangler");

  // For mange forkerte logins fra samme netværk, uanset initialer
  if (await ipErSpaerret(await klientIp())) {
    await logHaendelse("ip-spaerret", { initials: initialer });
    redirect("/login?fejl=spaerret");
  }

  const bruger = await db.user.findUnique({ where: { initials: initialer } });
  if (bruger?.lockedUntil && bruger.lockedUntil > new Date()) redirect("/login?fejl=spaerret");

  // Samme svar — og samme svartid — uanset om det er initialerne eller PIN'en der er forkert.
  const pinOk = bruger ? tjekPin(pin, bruger.pinHash) : tjekPinUdenBruger(pin);
  if (!bruger || !bruger.isActive || !pinOk) {
    await logHaendelse("login-fejl", { userId: bruger?.id, initials: initialer });
    if (bruger) {
      const forsoeg = bruger.failedLogins + 1;
      const spaer = forsoeg >= MAKS_FORSOEG;
      const minutter = spaerreMinutter(bruger.lockouts);
      await db.user.update({
        where: { id: bruger.id },
        data: {
          failedLogins: spaer ? 0 : forsoeg,
          ...(spaer ? { lockedUntil: new Date(Date.now() + minutter * 60_000), lockouts: { increment: 1 } } : {}),
        },
      });
      if (spaer) await logHaendelse("login-spaerret", { userId: bruger.id, initials: bruger.initials, detail: `${minutter} min` });
    }
    redirect("/login?fejl=forkert");
  }

  await db.user.update({ where: { id: bruger.id }, data: { lastLoginAt: new Date(), failedLogins: 0, lockouts: 0, lockedUntil: null } });
  await logHaendelse("login-ok", { userId: bruger.id, initials: bruger.initials });
  await saetSession(bruger.id, bruger.initials, bruger.sessionVersion);
  // Brugerens udseende følger med til den enhed der logges ind på
  (await cookies()).set(TEMA_KIKS, gyldigtTema(bruger.uiTheme), { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  redirect("/dashboard");
}

export async function logUd() {
  await ryddSession();
  redirect("/login");
}

/** Første bruger oprettes uden login — men kun så længe der slet ingen brugere er. */
export async function opretFoersteAdmin(formData: FormData) {
  if ((await db.user.count()) > 0) redirect("/login");
  if (!opsaetningskodeOk(tekst(formData.get("kode")))) redirect("/opsaetning?fejl=kode");

  const initialer = tekst(formData.get("initials"))?.toUpperCase();
  const navn = tekst(formData.get("name"));
  const pin = tekst(formData.get("pin"));
  if (!initialer || !navn || !pin) redirect("/opsaetning?fejl=mangler");
  if (!PIN_MOENSTER.test(pin) || svagPin(pin)) redirect("/opsaetning?fejl=pin");

  const bruger = await db.user.create({
    data: {
      initials: initialer,
      name: navn,
      email: tekst(formData.get("email")),
      // Den første bruger skal kunne komme ind i Indstillinger.
      role: "superadmin",
      pinHash: hashPin(pin),
    },
  });
  await logHaendelse("bruger-oprettet", { userId: bruger.id, initials: bruger.initials, detail: "første superadministrator" });
  await saetSession(bruger.id, bruger.initials, bruger.sessionVersion);
  redirect("/dashboard");
}

// ---------- Administration ----------

export async function opretBruger(formData: FormData) {
  const mig = await kraevSuperAdmin();
  const initialer = tekst(formData.get("initials"))?.toUpperCase();
  const navn = tekst(formData.get("name"));
  const pin = tekst(formData.get("pin"));
  if (!initialer || !navn || !pin) redirect("/indstillinger/brugere?ny-bruger=1&fejl=mangler");
  if (!PIN_MOENSTER.test(pin)) redirect("/indstillinger/brugere?ny-bruger=1&fejl=pin");
  if (svagPin(pin)) redirect("/indstillinger/brugere?ny-bruger=1&fejl=svag-pin");

  const findes = await db.user.findUnique({ where: { initials: initialer } });
  if (findes) redirect("/indstillinger/brugere?ny-bruger=1&fejl=initialer");

  await db.user.create({
    data: {
      initials: initialer,
      name: navn,
      email: tekst(formData.get("email")),
      phone: formaterTelefon(tekst(formData.get("phone"))),
      mobile: formaterTelefon(tekst(formData.get("mobile"))),
      title: tekst(formData.get("title")),
      senderProfileId: tekst(formData.get("senderProfileId")),
      role: tolkRolle(formData.get("role")),
      pinHash: hashPin(pin),
    },
  });
  await logHaendelse("bruger-oprettet", { userId: mig.id, initials: mig.initials, detail: `${initialer} som ${tolkRolle(formData.get("role"))}` });
  revalidatePath("/indstillinger/brugere");
  redirect("/indstillinger/brugere?besked=oprettet");
}

export async function gemBruger(id: string, formData: FormData) {
  const mig = await kraevSuperAdmin();
  const navn = tekst(formData.get("name"));
  const nyRolle = tolkRolle(formData.get("role"));
  const aktiv = formData.get("isActive") === "on";

  // Der skal altid være mindst én aktiv superadministrator — ellers kan
  // ingen komme ind i Indstillinger igen.
  if (nyRolle !== "superadmin" || !aktiv) {
    const andre = await db.user.count({ where: { role: "superadmin", isActive: true, NOT: { id } } });
    if (andre === 0) redirect("/indstillinger/brugere?fejl=sidste-admin");
  }

  const foer = await db.user.findUnique({ where: { id }, select: { role: true, isActive: true, initials: true } });
  if (!foer) redirect("/indstillinger/brugere");
  // Ny rolle eller deaktivering virker med det samme — også på enheder, der allerede er logget ind.
  const nyeRettigheder = foer.role !== nyRolle || foer.isActive !== aktiv;

  await db.user.update({
    where: { id },
    data: {
      ...(nyeRettigheder ? { sessionVersion: { increment: 1 } } : {}),
      name: navn ?? "Uden navn",
      email: tekst(formData.get("email")),
      phone: formaterTelefon(tekst(formData.get("phone"))),
      mobile: formaterTelefon(tekst(formData.get("mobile"))),
      title: tekst(formData.get("title")),
      senderProfileId: tekst(formData.get("senderProfileId")),
      role: nyRolle,
      isActive: aktiv,
    },
  });
  if (nyeRettigheder) {
    const hvad = [foer.role !== nyRolle ? `rolle ${foer.role} → ${nyRolle}` : "", foer.isActive !== aktiv ? (aktiv ? "aktiveret" : "deaktiveret") : ""].filter(Boolean).join(", ");
    await logHaendelse("bruger-aendret", { userId: mig.id, initials: mig.initials, detail: `${foer.initials}: ${hvad}` });
  }
  revalidatePath("/indstillinger/brugere");
  redirect("/indstillinger/brugere?besked=gemt");
}

export async function nulstilPin(id: string, formData: FormData) {
  const mig = await kraevSuperAdmin();
  const pin = tekst(formData.get("pin"));
  if (!pin || !PIN_MOENSTER.test(pin)) redirect("/indstillinger/brugere?fejl=pin");
  if (svagPin(pin)) redirect("/indstillinger/brugere?fejl=svag-pin");
  // Ny PIN logger brugeren ud alle steder og ophæver en eventuel spærring.
  const b = await db.user.update({
    where: { id },
    data: { pinHash: hashPin(pin), sessionVersion: { increment: 1 }, failedLogins: 0, lockouts: 0, lockedUntil: null },
    select: { initials: true },
  });
  await logHaendelse("pin-nulstillet", { userId: mig.id, initials: mig.initials, detail: b.initials });
  revalidatePath("/indstillinger/brugere");
  redirect("/indstillinger/brugere?besked=pin");
}

export async function sletBruger(id: string) {
  const mig = await kraevSuperAdmin();
  if (id === mig.id) redirect("/indstillinger/brugere?fejl=sig-selv");
  const andre = await db.user.count({ where: { role: "superadmin", isActive: true, NOT: { id } } });
  if (andre === 0) redirect("/indstillinger/brugere?fejl=sidste-admin");
  const b = await db.user.delete({ where: { id }, select: { initials: true } });
  await logHaendelse("bruger-slettet", { userId: mig.id, initials: mig.initials, detail: b.initials });
  revalidatePath("/indstillinger/brugere");
  redirect("/indstillinger/brugere?besked=slettet");
}

/** Logger brugeren ud på alle enheder (fx efter en mistet telefon). */
export async function logUdAlleSteder(id: string) {
  const mig = await kraevSuperAdmin();
  const b = await db.user.update({
    where: { id },
    data: { sessionVersion: { increment: 1 } },
    select: { initials: true },
  });
  await logHaendelse("log-ud-alle", { userId: mig.id, initials: mig.initials, detail: b.initials });
  revalidatePath("/indstillinger/brugere");
  if (id === mig.id) redirect("/login");
  redirect("/indstillinger/brugere?besked=logget-ud");
}

/** Ophæver en login-spærring med det samme. */
export async function ophaevSpaerring(id: string) {
  const mig = await kraevSuperAdmin();
  const b = await db.user.update({
    where: { id },
    data: { failedLogins: 0, lockouts: 0, lockedUntil: null },
    select: { initials: true },
  });
  await logHaendelse("bruger-aendret", { userId: mig.id, initials: mig.initials, detail: `${b.initials}: spærring ophævet` });
  revalidatePath("/indstillinger/brugere");
  redirect("/indstillinger/brugere?besked=ophaevet");
}
