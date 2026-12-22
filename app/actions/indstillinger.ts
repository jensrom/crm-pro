"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { kraevSuperAdmin, kraevOpsaetning } from "@/lib/auth";
import { gyldigBaggrund, gyldigStyrke } from "@/lib/baggrunde";
import { tal, tekst } from "@/lib/formular";
import { formaterTelefon } from "@/lib/telefon";


/** Et logo skal kunne ligge i databasen uden at gøre den tung. */
const MAKS_LOGO_BYTES = 400_000;
const TILLADTE = ["image/png", "image/jpeg", "image/svg+xml", "image/webp", "image/gif"];

function opfrisk() {
  revalidatePath("/", "layout");
  revalidatePath("/indstillinger/whitelabel");
}

export async function gemWhitelabel(formData: FormData) {
  await kraevSuperAdmin();
  const data: {
    brandSubtitle: string | null;
    brandMarkText: string | null;
    brandLogo?: string | null;
  } = {
    brandSubtitle: tekst(formData.get("brandSubtitle")),
    brandMarkText: tekst(formData.get("brandMarkText"))?.slice(0, 3) ?? null,
  };

  if (formData.get("fjernLogo") === "on") {
    data.brandLogo = null;
  } else {
    const fil = formData.get("logo");
    if (fil instanceof File && fil.size > 0) {
      if (!TILLADTE.includes(fil.type)) {
        redirect("/indstillinger/whitelabel?fejl=filtype");
      }
      if (fil.size > MAKS_LOGO_BYTES) {
        redirect("/indstillinger/whitelabel?fejl=stoerrelse");
      }
      const base64 = Buffer.from(await fil.arrayBuffer()).toString("base64");
      data.brandLogo = `data:${fil.type};base64,${base64}`;
    }
  }

  await db.settings.upsert({
    where: { id: "singleton" },
    update: data,
    create: { id: "singleton", ...data },
  });
  opfrisk();
  redirect("/indstillinger/whitelabel?besked=gemt");
}

/** Baggrundsbilledet: stort nok til en skærm, småt nok til at gå gennem en server-handling (4,5 MB). */
const MAKS_BAGGRUND_BYTES = 3_000_000;
const BAGGRUND_TYPER = ["image/jpeg", "image/png", "image/webp"];

/** Indstillinger → Udseende: appens svage baggrund under glasset. */
export async function gemUdseende(formData: FormData) {
  await kraevSuperAdmin();
  const moenster = gyldigBaggrund(tekst(formData.get("bgPattern")));
  const data: { bgPattern: string; bgStrength: number; bgMobile: boolean; bgImage?: string | null } = {
    bgPattern: moenster,
    bgStrength: gyldigStyrke(Number(formData.get("bgStrength"))),
    bgMobile: formData.get("bgMobile") === "on",
  };

  if (formData.get("fjernBillede") === "on") data.bgImage = null;
  const fil = formData.get("bgFil");
  if (fil instanceof File && fil.size > 0) {
    if (!BAGGRUND_TYPER.includes(fil.type)) redirect("/indstillinger/udseende?fejl=filtype");
    if (fil.size > MAKS_BAGGRUND_BYTES) redirect("/indstillinger/udseende?fejl=stoerrelse");
    data.bgImage = `data:${fil.type};base64,${Buffer.from(await fil.arrayBuffer()).toString("base64")}`;
    data.bgPattern = "billede";
  }
  // "Eget billede" uden et billede giver ingen mening — så falder vi tilbage til standard.
  if (data.bgPattern === "billede") {
    const har = data.bgImage ?? (await db.settings.findUnique({ where: { id: "singleton" }, select: { bgImage: true } }))?.bgImage;
    if (!har) data.bgPattern = "aurora";
  }

  await db.settings.upsert({ where: { id: "singleton" }, update: data, create: { id: "singleton", ...data } });
  revalidatePath("/", "layout");
  redirect("/indstillinger/udseende?besked=gemt");
}

export async function gemDatagrundlag(formData: FormData) {
  await kraevSuperAdmin();
  const note = tekst(formData.get("dataSourceNote"));
  await db.settings.upsert({
    where: { id: "singleton" },
    update: { dataSourceNote: note },
    create: { id: "singleton", dataSourceNote: note },
  });
  revalidatePath("/dashboard");
  revalidatePath("/indstillinger/whitelabel");
  redirect("/indstillinger/whitelabel?besked=note");
}

/** Afsenderoplysninger og standardtekster til licensbevis og ordrebekræftelse. */
export async function gemDokumentindstillinger(formData: FormData) {
  await kraevOpsaetning();
  const moms = tekst(formData.get("docVatRate"));
  const n = moms == null ? null : Number(moms.replace(",", "."));
  await db.settings.upsert({
    where: { id: "singleton" },
    create: { id: "singleton" },
    update: {
      docCompanyName: tekst(formData.get("docCompanyName")),
      docDepartment: tekst(formData.get("docDepartment")),
      docCvr: tekst(formData.get("docCvr")),
      docAddress: tekst(formData.get("docAddress")),
      docZipCity: tekst(formData.get("docZipCity")),
      docCountry: tekst(formData.get("docCountry")),
      docEmail: tekst(formData.get("docEmail")),
      docPhone: formaterTelefon(tekst(formData.get("docPhone"))),
      docWebsite: tekst(formData.get("docWebsite")),
      docBankInfo: tekst(formData.get("docBankInfo")),
      docPaymentTerms: tekst(formData.get("docPaymentTerms")),
      ...(formData.has("docVatRate") ? { docVatRate: n != null && Number.isFinite(n) ? n : null } : {}),
      docCertText: tekst(formData.get("docCertText")),
      docOrderText: tekst(formData.get("docOrderText")),
    },
  });
  revalidatePath("/indstillinger/dokumenter");
  redirect("/indstillinger/dokumenter?besked=gemt");
}

// ============================================================
// AFSENDERPROFILER (afdelinger, fx Aarhus og Odense)
// ============================================================

const DOK = "/indstillinger/dokumenter";

function profilData(formData: FormData) {
  return {
    department: tekst(formData.get("department")),
    companyName: tekst(formData.get("companyName")),
    cvr: tekst(formData.get("cvr")),
    address: tekst(formData.get("address")),
    zipCity: tekst(formData.get("zipCity")),
    country: tekst(formData.get("country")),
    email: tekst(formData.get("email")),
    phone: formaterTelefon(tekst(formData.get("phone"))),
    website: tekst(formData.get("website")),
    bankInfo: tekst(formData.get("bankInfo")),
  };
}

export async function opretAfsenderprofil(formData: FormData) {
  const mig = await kraevOpsaetning();
  const name = tekst(formData.get("name"));
  if (!name) redirect(`${DOK}?fejl=profil-navn`);
  const isDefault = formData.get("isDefault") === "on" || (await db.senderProfile.count()) === 0;
  const sidste = await db.senderProfile.findFirst({ orderBy: { sortOrder: "desc" } });
  await db.$transaction(async (tx) => {
    if (isDefault) await tx.senderProfile.updateMany({ data: { isDefault: false } });
    await tx.senderProfile.create({
      data: { name, ...profilData(formData), isDefault, sortOrder: (sidste?.sortOrder ?? 0) + 1, updatedBy: mig.initials },
    });
  });
  revalidatePath(DOK);
  revalidatePath("/indstillinger/brugere");
  redirect(`${DOK}?besked=profil-oprettet#profiler`);
}

export async function gemAfsenderprofil(id: string, formData: FormData) {
  const mig = await kraevOpsaetning();
  const name = tekst(formData.get("name"));
  if (!name) redirect(`${DOK}?fejl=profil-navn#profiler`);
  const isDefault = formData.get("isDefault") === "on";
  await db.$transaction(async (tx) => {
    if (isDefault) await tx.senderProfile.updateMany({ where: { NOT: { id } }, data: { isDefault: false } });
    await tx.senderProfile.update({
      where: { id },
      data: { name, ...profilData(formData), isDefault, isActive: formData.get("isActive") === "on", updatedBy: mig.initials },
    });
  });
  revalidatePath(DOK);
  revalidatePath("/indstillinger/brugere");
  redirect(`${DOK}?besked=profil-gemt#profiler`);
}

/** Sletter profilen. Brugere og dokumenter der pegede på den, falder tilbage til standardprofilen. */
export async function sletAfsenderprofil(id: string) {
  await kraevOpsaetning();
  await db.senderProfile.delete({ where: { id } });
  revalidatePath(DOK);
  revalidatePath("/indstillinger/brugere");
  redirect(`${DOK}?besked=profil-slettet#profiler`);
}


/**
 * Opdater dokumenter: bygger de gemte PDF'er af tilbud og ordrebekræftelser i
 * kundernes filbokse igen med de nuværende afsenderoplysninger (firmanavn,
 * adresse, logo, betingelser). Filen erstattes på samme filboks-post, så links
 * og historik bevares. Numre, datoer, linjer og priser ændres ikke.
 */
export async function opdaterDokumenter() {
  const mig = await kraevOpsaetning();
  const [{ ordrePdf }, { saniterFilnavn }] = await Promise.all([import("@/lib/ordre-pdf"), import("@/lib/filer")]);
  const ordrer = await db.order.findMany({
    where: { attachmentId: { not: null }, companyId: { not: null } },
    select: { id: true, attachmentId: true },
    orderBy: { createdAt: "asc" },
  });

  let opdateret = 0;
  let fejl = 0;
  const KOE = 4;
  for (let i = 0; i < ordrer.length; i += KOE) {
    await Promise.all(
      ordrer.slice(i, i + KOE).map(async (o) => {
        try {
          const pdf = await ordrePdf(o.id);
          if (!pdf) return;
          const r = await db.attachment.updateMany({
            where: { id: o.attachmentId! },
            data: { data: Buffer.from(pdf.bytes), sizeBytes: pdf.bytes.byteLength, filename: saniterFilnavn(pdf.navn) },
          });
          if (r.count) opdateret++;
        } catch {
          fejl++;
        }
      })
    );
  }

  await db.settings.upsert({
    where: { id: "singleton" },
    update: { updatedBy: mig.initials },
    create: { id: "singleton", updatedBy: mig.initials },
  });
  revalidatePath("/", "layout");
  redirect(`/indstillinger/dokumenter?besked=dokumenter&antal=${opdateret}${fejl ? `&fejlede=${fejl}` : ""}`);
}

/** Indstillinger → Dokumenter: salgs- og leveringsbetingelser bag på ordrebekræftelsen. Kun superadministrator. */
export async function gemSalgsbetingelser(formData: FormData) {
  await kraevSuperAdmin();
  const standard = formData.get("standard") === "on";
  const raa = String(formData.get("salesTerms") ?? "").replace(/\r/g, "").slice(0, 60_000);
  const data = {
    salesTermsEnabled: formData.get("salesTermsEnabled") === "on",
    salesTerms: standard || !raa.trim() ? null : raa,
  };
  await db.settings.upsert({ where: { id: "singleton" }, update: data, create: { id: "singleton", ...data } });
  revalidatePath("/indstillinger/dokumenter");
  redirect("/indstillinger/dokumenter?besked=salgsbetingelser#salgsbetingelser");
}
