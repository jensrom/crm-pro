import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { sikrKontrakter } from "@/lib/kontrakter";
import { hentSession } from "@/lib/auth";
import { brugerensProfilId, dokumentFilnavn, fraIsoDato, hentAfsender, subNr, noegleNr } from "@/lib/dokumenter";
import { licensmodel } from "@/lib/katalog";
import { kanLaese } from "@/lib/roller";
import { lavLicensbevis } from "@/lib/pdf";
import { gemDokumentIFilboks } from "@/lib/filer";
import { kundeNr } from "@/lib/kundenr";

export const runtime = "nodejs";

/**
 * Licensbevis som PDF.
 *   ?kunde=<id>&linje=<id>&linje=<id>…&fra_<id>=yyyy-mm-dd&til_<id>=yyyy-mm-dd[&gem=1]
 * Uden linje-parametre kommer alle kundens aktive licenser med.
 */
export async function GET(req: Request) {
  const session = await hentSession();
  if (!session) return new NextResponse("Ikke logget ind", { status: 401 });
  if (!kanLaese(session.ret.salg)) return new NextResponse("Ingen adgang", { status: 403 });

  const q = new URL(req.url).searchParams;
  const kundeId = q.get("kunde");
  if (!kundeId) return new NextResponse("Kunde mangler", { status: 400 });
  const valgte = q.getAll("linje");

  await sikrKontrakter(kundeId);
  const kunde = await db.company.findUnique({
    where: { id: kundeId },
    include: {
      customerProducts: {
        where: { isActive: true, ...(valgte.length ? { id: { in: valgte } } : {}) },
        include: { product: { include: { family: true } }, contract: { select: { subNumber: true } } },
        orderBy: [{ contract: { subNumber: "asc" } }, { createdAt: "asc" }],
      },
    },
  });
  if (!kunde) return new NextResponse("Kunden findes ikke", { status: 404 });
  if (kunde.customerProducts.length === 0) {
    return NextResponse.redirect(new URL(`/kunder/${kundeId}/licensbevis`, req.url), 303);
  }

  const linjer = kunde.customerProducts
    .sort((a, b) => (a.product.family?.sortOrder ?? 999) - (b.product.family?.sortOrder ?? 999) || (a.contract?.subNumber ?? a.subNumber ?? 0) - (b.contract?.subNumber ?? b.subNumber ?? 0))
    .map((l) => ({
      sub: noegleNr(l),
      produkt: l.product.family?.name ?? "",
      licens: l.product.name,
      model: licensmodel(l.product.licenseModel).label,
      antal: l.seats,
      fra: fraIsoDato(q.get(`fra_${l.id}`)) ?? l.startDate,
      til: fraIsoDato(q.get(`til_${l.id}`)),
    }));

  const udstedt = new Date();
  const reference = linjer.length === 1 ? linjer[0].sub : `${linjer[0].sub} m.fl.`;
  const bytes = await lavLicensbevis({
    afsender: await hentAfsender(await brugerensProfilId(session.id)),
    kunde: {
      navn: kunde.name,
      afdeling: kunde.department,
      nummer: kundeNr(kunde.customerNumber),
      adresse: kunde.address,
      postby: [kunde.zipCode, kunde.city].filter(Boolean).join(" ") || null,
      land: kunde.country,
      cvr: kunde.orgNumber,
      // Idus konto-id ligger på produkterne; kundens gamle konto-id gælder, hvor de ikke har deres eget
      konto: [...new Set(kunde.customerProducts.map((l) => l.accountId ?? kunde.accountId).filter(Boolean))].join(", ") || null,
    },
    reference,
    udstedt,
    udstedtAf: session.name,
    linjer,
  });

  const navn = dokumentFilnavn({
    id: reference,
    kunde: kunde.department ? `${kunde.name} ${kunde.department}` : kunde.name,
    dato: udstedt,
    initialer: session.initials,
    produkt: [...new Set(linjer.map((l) => l.produkt || l.licens))].join(" + "),
    haendelse: "Licensbevis",
  });

  if (q.get("gem") === "1") {
    await gemDokumentIFilboks(kunde.id, navn, bytes, "licensbevis", session.initials);
    revalidatePath(`/kunder/${kunde.id}`);
  }

  return new NextResponse(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(navn)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
