import "server-only";
import { db } from "@/lib/db";
import { kontraktTerm, kontraktUdloeb, forskelligeUdloeb } from "@/lib/kontrakter";
import { dagTekst, plusDage, slutFraMaaneder } from "@/lib/perioder";
import { linjenavn } from "@/lib/katalog";
import { faktureringspris, fornyelsesMaanedspris, harLoebendeAftale, type AftaleLinje } from "@/lib/licensaftale";
import { dokNr, subNr } from "@/lib/dokumenter";
import { medLoebenummer } from "@/lib/nummerserie";
import { arkiverOrdre, naesteOrdrenummer } from "@/lib/ordre-pdf";
import { anvendOrdrePaaKunde } from "@/lib/ordre-anvend";
import { brugerensProfilId } from "@/lib/dokumenter";

/**
 * FORNYELSESSAGER
 *
 * Hver SUB-nøgle med abonnementer har altid én aktuel sag på sit udløb. Sagen
 * opstår af sig selv (sikrFornyelsessager), og når fornyelsen accepteres,
 * udstedes ordrebekræftelsen, udløbet flyttes — og næste sag opstår på den nye
 * dato. Ændres aftalen uden om sagen (fx en fornyelse lavet som almindelig
 * ordre), lukkes den gamle sag og en ny oprettes på det nye udløb.
 *
 *   aaben → sendt → accepteret          (ordre → intern salg; ny sag på næste udløb)
 *                 ↘ afvist → aaben      (kan genåbnes)
 *   aaben/sendt → lukket                (aftalen ændret uden om sagen)
 */

/** Påmindelsen på dashboardet: 1½ måned før udløb. */
export const PAAMINDELSE_DAGE = 45;
export const FORLAENGELSER = [1, 2, 3] as const;

export const SAGSSTATUS = {
  aaben: { label: "Afventer", variant: "warning" },
  sendt: { label: "Mail sendt", variant: "info" },
  accepteret: { label: "Accepteret", variant: "success" },
  afvist: { label: "Afvist", variant: "danger" },
  lukket: { label: "Lukket", variant: "muted" },
} as const;
export type Sagsstatus = keyof typeof SAGSSTATUS;
export const sagsstatus = (s: string) => SAGSSTATUS[s as Sagsstatus] ?? SAGSSTATUS.aaben;

/** Sager der venter på en handling. */
export const AKTIVE_STATUS = ["aaben", "sendt"];
/** Sager der hører til nøglens nuværende udløb og vises i "Kommende udløb". */
const AKTUELLE_STATUS = ["aaben", "sendt", "afvist"];

const aar = (n: number) => `${n} år`;
export const varighedTekst = (mdr: number) => (mdr % 12 === 0 ? aar(mdr / 12) : `${mdr} mdr.`);

const linjeVaelg = {
  where: { isActive: true },
  orderBy: { createdAt: "asc" as const },
  include: { product: { include: { family: true } } },
};

/**
 * Sørger for at hver nøgle med abonnementer har en sag på sit nuværende udløb,
 * og lukker åbne sager, hvis udløb ikke længere passer. Kan kaldes igen og igen
 * — den skriver kun, når der er noget at gøre.
 */
export async function sikrFornyelsessager(nu = new Date()) {
  const kontrakter = await db.contract.findMany({
    where: { company: { isActive: true }, lines: { some: { isActive: true } } },
    select: {
      id: true,
      companyId: true,
      lines: {
        where: { isActive: true },
        select: {
          seats: true, unitPriceMonth: true, startDate: true, endDate: true, termMonths: true, isActive: true,
          agreementStart: true, agreementEnd: true,
          product: { select: { licenseModel: true, pricePerUserMonth: true } },
        },
      },
      renewalCases: { where: { status: { in: AKTIVE_STATUS } }, select: { id: true, expiresAt: true } },
    },
  });

  const nye: { companyId: string; contractId: string; expiresAt: Date }[] = [];
  const forældede: string[] = [];
  for (const k of kontrakter) {
    const udloeb = kontraktUdloeb(k.lines, nu);
    for (const c of k.renewalCases) if (!udloeb || c.expiresAt.getTime() !== udloeb.getTime()) forældede.push(c.id);
    if (udloeb) nye.push({ companyId: k.companyId, contractId: k.id, expiresAt: udloeb });
  }
  if (forældede.length) {
    await db.renewalCase.updateMany({
      where: { id: { in: forældede }, status: { in: AKTIVE_STATUS } },
      data: { status: "lukket", note: "Aftalens udløb er ændret uden om sagen" },
    });
  }
  if (nye.length) await db.renewalCase.createMany({ data: nye, skipDuplicates: true });

  // Står udløbet igen på en dato, hvis sag er lukket eller accepteret (fx efter en rettelse af
  // datoen), genåbnes den sag — ellers ville aftalen stå uden påmindelse.
  if (nye.length) {
    const aktuel = new Map(nye.map((n) => [n.contractId, n.expiresAt.getTime()]));
    const afsluttede = await db.renewalCase.findMany({
      where: {
        contractId: { in: [...aktuel.keys()] },
        // En accept der lige er i gang (datoen er ikke flyttet endnu) må ikke genåbnes
        OR: [{ status: "lukket" }, { status: "accepteret", decidedAt: { lt: new Date(nu.getTime() - 10 * 60_000) } }],
      },
      select: { id: true, contractId: true, expiresAt: true },
    });
    const genaabn = afsluttede.filter((c) => aktuel.get(c.contractId) === c.expiresAt.getTime()).map((c) => c.id);
    if (genaabn.length) {
      await db.renewalCase.updateMany({
        where: { id: { in: genaabn }, status: "lukket" },
        data: { status: "aaben", note: null },
      });
      await db.renewalCase.updateMany({
        where: { id: { in: genaabn }, status: "accepteret" },
        data: { status: "aaben", years: null, orderId: null, decidedAt: null, decidedBy: null, note: "Genåbnet: aftalen udløber igen på denne dato" },
      });
    }
  }
}

type LinjeMedProdukt = AftaleLinje & {
  noRenewal?: boolean;
  product: { name: string; licenseModel: string; pricePerUserMonth: number | null; family: { name: string } | null };
};

/** Linjer med en løbende aftale (abonnement eller perpetual med PUS-aftale) — se lib/licensaftale.ts. */
const erAbonnement = (l: AftaleLinje) => harLoebendeAftale({ ...l, isActive: true });
const maanedspris = (l: LinjeMedProdukt) => fornyelsesMaanedspris(l);

/** Nøglens produkt i én tekst — en nøgle hører til ét produkt, men kan have flere pakker. */
export function produktTekst(linjer: LinjeMedProdukt[]) {
  return [...new Set(linjer.filter(erAbonnement).map((l) => linjenavn(l.product)))].join(", ") || "–";
}

/** Årsprisen for nøglens løbende aftaler = summen af faktureringspriserne. null = en linje mangler pris. */
export function aarspris(linjer: LinjeMedProdukt[]) {
  let sum = 0;
  for (const l of linjer.filter(erAbonnement)) {
    const p = faktureringspris(l);
    if (p == null) return null;
    sum += p;
  }
  return sum;
}

/** Ordrenummer og intern status for ordrer lavet af fornyelsessager. */
async function internStatusFor(orderIds: (string | null)[]) {
  const ids = orderIds.filter((x): x is string => !!x);
  const ordrer = ids.length
    ? await db.order.findMany({ where: { id: { in: ids } }, select: { id: true, kind: true, number: true, internStatus: true } })
    : [];
  return new Map(ordrer.map((o) => [o.id, { id: o.id, nr: dokNr(o), internStatus: o.internStatus }]));
}

/** "Kommende udløb": nøglernes aktuelle sager sorteret efter dato. */
export async function hentKommendeUdloeb(nu = new Date()) {
  await sikrFornyelsessager(nu);
  const sager = await db.renewalCase.findMany({
    where: { status: { in: AKTUELLE_STATUS }, company: { isActive: true } },
    orderBy: { expiresAt: "asc" },
    include: {
      company: { select: { id: true, name: true } },
      contract: { select: { id: true, subNumber: true, lines: linjeVaelg } },
    },
  });
  // Den seneste accepterede fornyelse pr. nøgle, så man kan se, om den stadig er hos intern salg
  const accepterede = await db.renewalCase.findMany({
    where: { contractId: { in: sager.map((s) => s.contractId) }, status: "accepteret", orderId: { not: null } },
    orderBy: { expiresAt: "desc" },
    select: { contractId: true, orderId: true },
  });
  const senesteOrdre = new Map<string, string>();
  for (const a of accepterede) if (!senesteOrdre.has(a.contractId) && a.orderId) senesteOrdre.set(a.contractId, a.orderId);
  const ordrer = await internStatusFor([...senesteOrdre.values()]);

  return sager.map((s) => {
    const linjer = s.contract.lines.filter(erAbonnement);
    const sidste = ordrer.get(senesteOrdre.get(s.contractId) ?? "") ?? null;
    return {
      id: s.id,
      status: s.status,
      udloeb: s.expiresAt,
      dageTil: Math.round((s.expiresAt.getTime() - nu.getTime()) / 86_400_000),
      kunde: s.company,
      sub: subNr(s.contract.subNumber),
      produkt: produktTekst(linjer),
      licenser: linjer.reduce((n, l) => n + l.seats, 0),
      aarspris: aarspris(linjer),
      termMdr: kontraktTerm(linjer.map((l) => ({ ...l, isActive: true }))),
      mailSendt: s.mailSentAt,
      /** Sidste fornyelses ordre, hvis den stadig er hos intern salg */
      hosIntern: sidste && sidste.internStatus && sidste.internStatus !== "afsluttet" ? sidste : null,
      /** Alle licenser på nøglen er markeret "Bliver ikke forlænget": ingen påmindelse */
      forlaengesIkke: linjer.length > 0 && linjer.every((l) => l.noRenewal),
    };
  });
}
export type KommendeUdloeb = Awaited<ReturnType<typeof hentKommendeUdloeb>>[number];

/** Én sag med alt sagssiden skal bruge. */
export async function hentFornyelsessag(id: string, nu = new Date()) {
  await sikrFornyelsessager(nu);
  const sag = await db.renewalCase.findUnique({
    where: { id },
    include: {
      company: {
        include: {
          contacts: { where: { isActive: true }, orderBy: [{ isPrimary: "desc" }, { firstName: "asc" }] },
        },
      },
      contract: { include: { lines: linjeVaelg } },
    },
  });
  if (!sag) return null;
  const linjer = sag.contract.lines.filter(erAbonnement);
  const [ordre, naeste, tidligere] = await Promise.all([
    sag.orderId ? db.order.findUnique({ where: { id: sag.orderId }, include: { lines: { orderBy: { sortOrder: "asc" } } } }) : null,
    // Sagen der kom efter en accept: nøglens nye aktuelle sag
    sag.status === "accepteret"
      ? db.renewalCase.findFirst({
          where: { contractId: sag.contractId, expiresAt: { gt: sag.expiresAt }, status: { not: "lukket" } },
          orderBy: { expiresAt: "asc" },
          select: { id: true, expiresAt: true },
        })
      : null,
    db.renewalCase.findMany({
      where: { contractId: sag.contractId, id: { not: sag.id }, status: { in: ["accepteret", "afvist"] } },
      orderBy: { expiresAt: "desc" },
      take: 5,
      select: { id: true, expiresAt: true, status: true, years: true, orderId: true },
    }),
  ]);
  const tidligereOrdrer = await internStatusFor(tidligere.map((t) => t.orderId));
  return {
    sag,
    linjer,
    produkt: produktTekst(linjer),
    aarspris: aarspris(linjer),
    termMdr: kontraktTerm(linjer.map((l) => ({ ...l, isActive: true }))),
    forlaengesIkke: linjer.length > 0 && linjer.every((l) => l.noRenewal),
    skaeveUdloeb: forskelligeUdloeb(linjer.map((l) => ({ ...l, isActive: true })), nu),
    ordre,
    naeste,
    tidligere: tidligere.map((t) => ({ ...t, ordre: t.orderId ? tidligereOrdrer.get(t.orderId) ?? null : null })),
  };
}

/** Den nye periode ved en forlængelse på n år: dagen efter udløb og n × 12 måneder frem. */
export function forlaengelsesPeriode(udloeb: Date, aar: number) {
  const fra = plusDage(udloeb, 1);
  return { fra, til: slutFraMaaneder(fra, aar * 12), maaneder: aar * 12 };
}

// ------------------------------------------------------------------
// Mailen til kunden
// ------------------------------------------------------------------

export const STANDARD_EMNE = "Fornyelse af jeres %PRODUKT%-aftale – udløber %UDLØBSDATO%";
export const STANDARD_TEKST = `Hej %KONTAKTPERSON%

Jeres aftale på %PRODUKT% (%SUB%) med %LICENSER% udløber den %UDLØBSDATO%.

Vi vil gerne sikre, at I kan fortsætte uden afbrydelse. Aftalen kan forlænges med 1, 2 eller 3 år på de nuværende vilkår.

Svar blot på denne mail med den periode, I ønsker, så sender vi en ordrebekræftelse. Skal antallet af brugere ændres, eller vil I høre om mulighederne for at udvide, tager jeg gerne en snak.

Med venlig hilsen
%BRUGERENS NAVN%`;

export const FLETTEFELTER = ["%KONTAKTPERSON%", "%KUNDENAVN%", "%PRODUKT%", "%SUB%", "%LICENSER%", "%UDLØBSDATO%", "%ÅRSPRIS%", "%BRUGERENS NAVN%"];

export async function hentFornyelsesmail() {
  const s = await db.settings.findUnique({ where: { id: "singleton" }, select: { renewalMailSubject: true, renewalMailBody: true } });
  return { emne: s?.renewalMailSubject ?? STANDARD_EMNE, tekst: s?.renewalMailBody ?? STANDARD_TEKST };
}

/**
 * Fletter alt undtagen %KONTAKTPERSON% — den sættes i browseren, når
 * kontakten vælges, så emne og tekst kan rettes uden at miste valget.
 */
export function flet(t: string, v: { kunde: string; produkt: string; sub: string; licenser: number; udloeb: Date; aarspris: string; bruger: string }) {
  return t
    .replace(/%KUNDE ?NAVN%/gi, v.kunde)
    .replace(/%PRODUKT%/gi, v.produkt)
    .replace(/%SUB%/gi, v.sub)
    .replace(/%LICENSER%/gi, `${v.licenser} ${v.licenser === 1 ? "licens" : "licenser"}`)
    .replace(/%UDL(Ø|OE)BSDATO%/gi, dagTekst(v.udloeb))
    .replace(/%(Å|AA)RSPRIS%/gi, v.aarspris)
    .replace(/%BRUGERENS NAVN%/gi, v.bruger);
}

// ------------------------------------------------------------------
// Accept: ordrebekræftelse, nye datoer og næste sag
// ------------------------------------------------------------------

export class SagFejl extends Error {}

/**
 * Kunden har accepteret en forlængelse på n år:
 *   1. sagen låses som accepteret (kun én kan nå det, selv ved dobbeltklik)
 *   2. ordrebekræftelsen udstedes med en fornyelseslinje pr. licens på nøglen
 *   3. ordren lægges over på kunden: nyt udløb og aftaleperiode = n år
 *   4. PDF'en arkiveres i filboksen, og ordren sendes til intern salg (Pending),
 *      som bestiller hos leverandøren og følger den til levering
 *   5. næste sag oprettes på det nye udløb
 * Går noget galt før ordren findes, åbnes sagen igen.
 */
export async function accepterFornyelsessag(id: string, aarValg: number, mig: { id: string; initials: string; name: string }) {
  if (!FORLAENGELSER.includes(aarValg as 1 | 2 | 3)) throw new SagFejl("Vælg 1, 2 eller 3 år");
  const data = await hentFornyelsessag(id);
  if (!data) throw new SagFejl("Sagen findes ikke");
  const { sag, linjer } = data;
  if (!AKTIVE_STATUS.includes(sag.status)) throw new SagFejl("Sagen er allerede afgjort");
  if (linjer.length === 0) throw new SagFejl("Nøglen har ingen abonnementer at forny");

  const laast = await db.renewalCase.updateMany({
    where: { id, status: { in: AKTIVE_STATUS } },
    data: { status: "accepteret", years: aarValg, decidedAt: new Date(), decidedBy: mig.initials, note: null, updatedBy: mig.initials },
  });
  if (laast.count === 0) throw new SagFejl("Sagen er allerede afgjort");

  const p = forlaengelsesPeriode(sag.expiresAt, aarValg);
  const kunde = sag.company;
  const kontakt = kunde.contacts.find((c) => c.id === sag.contactId) ?? kunde.contacts[0] ?? null;
  const adresse = [kunde.department, kunde.address, [kunde.zipCode, kunde.city].filter(Boolean).join(" "), kunde.country !== "Danmark" ? kunde.country : null]
    .filter(Boolean)
    .join("\n");

  let ordreId: string;
  try {
    const ordre = await medLoebenummer(
      () => naesteOrdrenummer("ordre"),
      async (number) =>
        db.order.create({
          data: {
            kind: "ordre",
            number,
            companyId: kunde.id,
            contractId: sag.contractId,
            recipientName: kunde.name,
            recipientAttn: kontakt ? `${kontakt.firstName} ${kontakt.lastName}`.trim() : null,
            recipientAddress: adresse || null,
            recipientEmail: kontakt?.email ?? kunde.email ?? null,
            intro: `Hermed bekræftes fornyelse af jeres aftale ${subNr(sag.contract.subNumber)} for %KUNDENAVN% i ${aar(aarValg)}, fra ${dagTekst(p.fra)} til ${dagTekst(p.til)}.`,
            orderDate: new Date(),
            senderProfileId: await brugerensProfilId(mig.id),
            status: "godkendt",
            acceptedAt: new Date(),
            acceptedBy: mig.initials,
            createdBy: mig.initials,
            // Fornyelsen skal bestilles hos leverandøren: direkte videre til intern salg
            internStatus: "pending",
            internSentAt: new Date(),
            internSentBy: mig.initials,
            lines: {
              create: linjer.map((l, i) => ({
                productId: l.productId,
                customerProductId: l.id,
                lineKind: "fornyelse",
                description: `Fornyelse: ${linjenavn(l.product)}${l.agreementType ? ` (${l.agreementType})` : ""}`,
                details: l.product.documentText,
                quantity: l.seats,
                unitPrice: maanedspris(l),
                months: p.maaneder,
                periodStart: p.fra,
                periodEnd: p.til,
                licenseModel: "sub",
                sortOrder: i,
              })),
            },
          },
        })
    );
    ordreId = ordre.id;
  } catch (e) {
    await db.renewalCase.update({ where: { id }, data: { status: sag.status, years: null, decidedAt: null, decidedBy: null } });
    throw e;
  }

  await db.renewalCase.update({ where: { id }, data: { orderId: ordreId } });
  await anvendOrdrePaaKunde(ordreId, mig.initials);
  await db.logEntry.create({
    data: {
      companyId: kunde.id,
      kind: "aftale",
      content: `Fornyelse accepteret: ${data.produkt} (${subNr(sag.contract.subNumber)}) forlænget ${aar(aarValg)} til ${dagTekst(p.til)}`,
      author: mig.initials,
    },
  });
  await arkiverOrdre(ordreId, mig.initials);
  const nr = await db.order.findUnique({ where: { id: ordreId }, select: { kind: true, number: true } });
  if (nr) await db.logEntry.create({ data: { companyId: kunde.id, kind: "aftale", content: `${dokNr(nr)} sendt til intern salg (fornyelse)`, author: mig.initials } });
  await sikrFornyelsessager();
  return ordreId;
}
