"use server";

/** Fornyelsessager: mail til kunden, accept (1/2/3 år), afvisning og mailskabelonen. */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { kraevAdmin, kraevSkriv } from "@/lib/auth";
import { formular } from "@/lib/formular";
import { dagTekst } from "@/lib/perioder";
import { subNr } from "@/lib/dokumenter";
import { AKTIVE_STATUS, SagFejl, accepterFornyelsessag } from "@/lib/fornyelser";

function opfrisk(id: string, companyId?: string) {
  revalidatePath("/fornyelser");
  revalidatePath(`/fornyelser/${id}`);
  revalidatePath("/dashboard");
  if (companyId) revalidatePath(`/kunder/${companyId}`);
}

/** Kaldes når mailen åbnes i mailprogrammet: sagen står herefter som "Mail sendt". */
export async function markerMailSendt(id: string, contactId: string | null, til: string) {
  const mig = await kraevSkriv("salg");
  const sag = await db.renewalCase.findUnique({ where: { id }, include: { contract: { select: { subNumber: true } } } });
  if (!sag || !AKTIVE_STATUS.includes(sag.status)) return;
  const kontakt = contactId ? await db.contact.findFirst({ where: { id: contactId, companyId: sag.companyId } }) : null;
  const modtager = (kontakt?.email ?? til).slice(0, 200);
  await db.renewalCase.update({
    where: { id },
    data: { status: "sendt", contactId: kontakt?.id ?? null, mailTo: modtager, mailSentAt: new Date(), mailSentBy: mig.initials, updatedBy: mig.initials },
  });
  await db.logEntry.create({
    data: {
      companyId: sag.companyId,
      kind: "aftale",
      content: `Fornyelsesmail sendt til ${kontakt ? `${kontakt.firstName} ${kontakt.lastName}`.trim() : modtager} (${subNr(sag.contract.subNumber)}, udløber ${dagTekst(sag.expiresAt)})`,
      author: mig.initials,
    },
  });
  opfrisk(id, sag.companyId);
}

/** Kunden har sagt ja til n år: ordre, nye datoer og næste sag. */
export async function accepterFornyelse(id: string, aar: number) {
  const mig = await kraevSkriv("salg");
  let ordreId: string;
  try {
    ordreId = await accepterFornyelsessag(id, aar, mig);
  } catch (e) {
    if (e instanceof SagFejl) redirect(`/fornyelser/${id}?fejl=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath("/ordrer");
  opfrisk(id);
  redirect(`/fornyelser/${id}?besked=accepteret&ordre=${ordreId}`);
}

/** Kunden forlænger ikke. Sagen forsvinder fra påmindelserne, men står stadig i listen. */
export async function afvisFornyelse(id: string, formData: FormData) {
  const mig = await kraevSkriv("salg");
  const note = formular(formData).tekst("note")?.slice(0, 500) ?? null;
  const sag = await db.renewalCase.findUnique({ where: { id }, include: { contract: { select: { subNumber: true } } } });
  if (!sag || !AKTIVE_STATUS.includes(sag.status)) return;
  await db.renewalCase.update({ where: { id }, data: { status: "afvist", note, decidedAt: new Date(), decidedBy: mig.initials, updatedBy: mig.initials } });
  await db.logEntry.create({
    data: {
      companyId: sag.companyId,
      kind: "aftale",
      content: `Fornyelse afvist af kunden: ${subNr(sag.contract.subNumber)}, udløber ${dagTekst(sag.expiresAt)}${note ? ` — ${note}` : ""}`,
      author: mig.initials,
    },
  });
  opfrisk(id, sag.companyId);
}

/** Fortryd en afvisning. */
export async function genaabnFornyelse(id: string) {
  const mig = await kraevSkriv("salg");
  const sag = await db.renewalCase.findUnique({ where: { id } });
  if (!sag || sag.status !== "afvist") return;
  await db.renewalCase.update({
    where: { id },
    data: { status: sag.mailSentAt ? "sendt" : "aaben", decidedAt: null, decidedBy: null, note: null, updatedBy: mig.initials },
  });
  opfrisk(id, sag.companyId);
}

/** Indstillinger → Salg → Fornyelsesmail. Tomt felt = standardteksten. */
export async function gemFornyelsesmail(formData: FormData) {
  const mig = await kraevAdmin();
  const f = formular(formData);
  const nulstil = f.flueben("nulstil");
  const data = {
    renewalMailSubject: nulstil ? null : f.tekst("emne")?.slice(0, 200) ?? null,
    renewalMailBody: nulstil ? null : f.tekst("tekst")?.slice(0, 5000) ?? null,
    updatedBy: mig.initials,
  };
  await db.settings.upsert({ where: { id: "singleton" }, update: data, create: { id: "singleton", ...data } });
  revalidatePath("/indstillinger/salg");
  redirect("/indstillinger/salg?gemt=fornyelsesmail");
}
