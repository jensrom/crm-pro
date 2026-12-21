import "server-only";
import { db } from "@/lib/db";
import { AKTIVE_INTERN } from "@/lib/intern";
import { AKTIVE_STATUS, PAAMINDELSE_DAGE } from "@/lib/fornyelser";
import { dokNr, subNr } from "@/lib/dokumenter";
import type { Session } from "@/lib/auth";
import { kanLaese } from "@/lib/roller";

/**
 * Notifikationer: ting brugeren skal tage stilling til.
 *
 * De beregnes løbende ud fra data — der er ingen kø at holde ved lige. En
 * notifikation forsvinder af sig selv, når sagen er løst (kunden har fået et
 * produkt, aktiviteten er afsluttet, tilbuddet er besvaret …). Det eneste der
 * gemmes, er hvad den enkelte bruger har læst, så tælleren kun viser nyt.
 *
 * Nøglen indeholder det, der gør notifikationen ny: skifter en fornyelsessag
 * status, eller udløber et tilbud, får den en ny nøgle og bliver ulæst igen.
 */
export type NotifType = "kunde" | "fornyelse" | "aktivitet" | "tilbud" | "intern";

export type Notifikation = {
  noegle: string;
  type: NotifType;
  /** handling = du skal gøre noget · advarsel = noget er overskredet · info */
  niveau: "handling" | "advarsel" | "info";
  titel: string;
  tekst: string;
  href: string;
  /** Hvornår sagen opstod eller forfalder (ISO) — bruges til sortering og visning */
  dato: string;
  laest: boolean;
  /** Kunde uden aktive produkter: kan sættes inaktiv eller beholdes direkte fra notifikationen */
  kundeId?: string;
};

const DAG = 864e5;
const midnat = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export async function hentNotifikationer(mig: Session): Promise<Notifikation[]> {
  const nu = new Date();
  const idag = midnat(nu);
  const salg = kanLaese(mig.ret.salg);
  const tom = Promise.resolve([] as never[]);

  const [udenProdukt, fornyelser, aktiviteter, tilbud, intern, laest] = await Promise.all([
    // Admin: aktive kunder uden ét eneste aktivt produkt — også helt nye kunder
    mig.erAdmin
      ? db.company.findMany({
          where: {
            isActive: true,
            inactiveAskDismissedAt: null,
            customerProducts: { none: { isActive: true } },
            orders: { none: { OR: [{ kind: "tilbud", status: "aaben" }, { internStatus: { in: AKTIVE_INTERN } }] } },
          },
          select: { id: true, name: true, department: true, createdAt: true, customerProducts: { select: { updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 1 } },
          orderBy: { name: "asc" },
        })
      : tom,
    // Aftaler der udløber inden for 1½ måned og stadig venter på kunden
    salg
      ? db.renewalCase.findMany({
          where: { status: { in: AKTIVE_STATUS }, company: { isActive: true }, expiresAt: { lte: new Date(nu.getTime() + PAAMINDELSE_DAGE * DAG) } },
          select: { id: true, status: true, expiresAt: true, company: { select: { name: true } }, contract: { select: { subNumber: true } } },
          orderBy: { expiresAt: "asc" },
          take: 30,
        })
      : tom,
    // Forfaldne og dagens aktiviteter
    salg
      ? db.activity.findMany({
          where: { completedAt: null, dueDate: { lt: new Date(idag.getTime() + DAG) } },
          select: { id: true, subject: true, dueDate: true, company: { select: { name: true } } },
          orderBy: { dueDate: "asc" },
          take: 30,
        })
      : tom,
    // Åbne tilbud der er udløbet eller udløber inden for 7 dage
    salg
      ? db.order.findMany({
          where: { kind: "tilbud", status: "aaben", validUntil: { lte: new Date(idag.getTime() + 8 * DAG) } },
          select: { id: true, kind: true, number: true, validUntil: true, recipientName: true },
          orderBy: { validUntil: "asc" },
          take: 30,
        })
      : tom,
    // Intern salg: ordrer der er sendt over og venter på bestilling.
    // Kun rollen Intern salg får den — admin/superadmin kan stadig se listen under Intern salg.
    mig.role === "intern_salg"
      ? db.order.findMany({
          where: { internStatus: "pending" },
          select: { id: true, kind: true, number: true, internSentAt: true, recipientName: true },
          orderBy: { internSentAt: "asc" },
          take: 30,
        })
      : tom,
    db.notifikationLaest.findMany({ where: { userId: mig.id }, select: { noegle: true } }),
  ]);

  const set = new Set(laest.map((l) => l.noegle));
  const ud: Omit<Notifikation, "laest">[] = [];

  for (const k of udenProdukt) {
    const navn = k.department ? `${k.name} · ${k.department}` : k.name;
    ud.push({
      noegle: `kunde-uden-produkt:${k.id}`,
      type: "kunde",
      niveau: "handling",
      titel: `${navn} har ingen aktive produkter`,
      tekst: "Står på listen over aktive kunder. Skal den sættes inaktiv?",
      href: `/kunder/${k.id}`,
      dato: (k.customerProducts[0]?.updatedAt ?? k.createdAt).toISOString(),
      kundeId: k.id,
    });
  }
  for (const s of fornyelser) {
    const dage = Math.round((midnat(s.expiresAt).getTime() - idag.getTime()) / DAG);
    ud.push({
      noegle: `fornyelse:${s.id}:${s.status}${dage < 0 ? ":udloebet" : ""}`,
      type: "fornyelse",
      niveau: dage < 0 ? "advarsel" : "handling",
      titel: dage < 0 ? `Aftale udløbet: ${s.company.name}` : `Aftale udløber om ${dage} ${dage === 1 ? "dag" : "dage"}: ${s.company.name}`,
      tekst: `${subNr(s.contract.subNumber)} · ${s.status === "sendt" ? "mail sendt, venter på svar" : "kunden er ikke kontaktet endnu"}`,
      href: `/fornyelser/${s.id}`,
      dato: s.expiresAt.toISOString(),
    });
  }
  for (const a of aktiviteter) {
    const forfalden = midnat(a.dueDate!) < idag;
    ud.push({
      noegle: `aktivitet:${a.id}:${forfalden ? "forfalden" : "idag"}`,
      type: "aktivitet",
      niveau: forfalden ? "advarsel" : "info",
      titel: forfalden ? `Forfalden: ${a.subject}` : `I dag: ${a.subject}`,
      tekst: a.company?.name ?? "Aktivitet",
      href: "/aktiviteter",
      dato: a.dueDate!.toISOString(),
    });
  }
  for (const t of tilbud) {
    const udloebet = midnat(t.validUntil!) < idag;
    ud.push({
      noegle: `tilbud:${t.id}:${udloebet ? "udloebet" : "snart"}`,
      type: "tilbud",
      niveau: udloebet ? "advarsel" : "info",
      titel: `${dokNr(t)} ${udloebet ? "er udløbet" : "udløber snart"}`,
      tekst: `${t.recipientName} · gyldigt til ${t.validUntil!.toLocaleDateString("da-DK")}`,
      href: `/ordrer/${t.id}`,
      dato: t.validUntil!.toISOString(),
    });
  }
  for (const o of intern) {
    ud.push({
      noegle: `intern:${o.id}:pending`,
      type: "intern",
      niveau: "handling",
      titel: `${dokNr(o)} venter hos intern salg`,
      tekst: o.recipientName,
      href: `/intern`,
      dato: (o.internSentAt ?? nu).toISOString(),
    });
  }

  // Handlinger først, så advarsler, så info — inden for hver: ældst først
  const rang = { handling: 0, advarsel: 1, info: 2 } as const;
  return ud
    .map((n) => ({ ...n, laest: set.has(n.noegle) }))
    .sort((a, b) => Number(a.laest) - Number(b.laest) || rang[a.niveau] - rang[b.niveau] || a.dato.localeCompare(b.dato));
}
