import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hentSession } from "@/lib/auth";
import { kanLaese } from "@/lib/roller";
import { dokNr } from "@/lib/dokumenter";

/**
 * Hurtigsøgning (Cove: adressefeltet / Ctrl K): kunder, kontakter,
 * opportunities og ordrer. Kræver login; salg vises kun for roller med adgang.
 */
export async function GET(req: Request) {
  const mig = await hentSession();
  if (!mig) return NextResponse.json({ fejl: "Ikke logget ind" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
  if (q.length < 2) return NextResponse.json({ resultater: [] });

  const i = { contains: q, mode: "insensitive" as const };
  const nr = Number(q.replace(/\D/g, ""));
  const salg = kanLaese(mig.ret.salg);

  const [kunder, kontakter, sager, ordrer] = await Promise.all([
    db.company.findMany({ where: { OR: [{ name: i }, { city: i }] }, take: 6, orderBy: [{ isActive: "desc" }, { name: "asc" }], select: { id: true, name: true, city: true, isActive: true } }),
    db.contact.findMany({
      where: { isActive: true, OR: [{ firstName: i }, { lastName: i }, { email: i }] },
      take: 6,
      select: { id: true, firstName: true, lastName: true, email: true, companyId: true, company: { select: { name: true } } },
    }),
    salg
      ? db.deal.findMany({ where: { title: i }, take: 5, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, stage: true, company: { select: { id: true, name: true } } } })
      : [],
    salg
      ? db.order.findMany({
          where: { OR: [{ recipientName: i }, { reference: i }, ...(nr ? [{ number: nr }] : [])] },
          take: 5,
          orderBy: { orderDate: "desc" },
          select: { id: true, kind: true, number: true, recipientName: true },
        })
      : [],
  ]);

  return NextResponse.json({
    resultater: [
      ...kunder.map((k) => ({ type: "Kunde", titel: k.name, under: [k.isActive ? null : "Inaktiv", k.city].filter(Boolean).join(" · "), href: `/kunder/${k.id}` })),
      ...kontakter.map((c) => ({
        type: "Kontakt",
        titel: `${c.firstName} ${c.lastName}`.trim(),
        under: [c.company?.name, c.email].filter(Boolean).join(" · "),
        href: `/kunder/${c.companyId}?fane=kontakter`,
      })),
      ...sager.map((d) => ({ type: "Opportunity", titel: d.title, under: d.company.name, href: `/kunder/${d.company.id}?fane=salg` })),
      ...ordrer.map((o) => ({ type: o.kind === "tilbud" ? "Tilbud" : "Ordre", titel: dokNr(o), under: o.recipientName, href: `/ordrer/${o.id}` })),
    ],
  });
}
