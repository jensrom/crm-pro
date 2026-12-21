import { PrismaClient } from "@prisma/client";
import { laesSessionKiks } from "@/lib/sessionkiks";

/**
 * Modeller der bærer en updatedBy-kolonne. Alt hvad der gemmes herfra bliver
 * stemplet med initialerne på den der sad ved tasterne.
 */
const STEMPLEDE = new Set([
  "Company", "Contact", "Product", "CustomerProduct", "Deal",
  "Activity", "User", "Ticket", "HourBundle", "CustomerNote", "Settings", "ProductFamily",
  "Contract", "SenderProfile", "RenewalCase",
]);

const SKRIVNINGER = new Set(["create", "createMany", "update", "updateMany", "upsert"]);

/**
 * Hvem sidder der lige nu?
 *
 * Initialerne kommer fra den signerede login-cookie, ikke fra et opslag i
 * databasen. Et opslag her ville betyde en ekstra læsning midt i en skrivning
 * — også inde i en transaktion — og det er den slags der låser sig fast over
 * et netværksdrev. Uden for en forespørgsel (klargøring, seed) er der ingen
 * cookie, og så stempler vi ikke.
 */
async function nuvaerendeInitialer(): Promise<string | null> {
  const kiks = await laesSessionKiks();
  return kiks?.initials ?? null;
}

/** Sætter updatedBy ind i det args-objekt den enkelte operation bruger. */
function stempl(args: any, operation: string, initialer: string) {
  const paa = (data: any) =>
    Array.isArray(data) ? data.map((d) => ({ ...d, updatedBy: initialer })) : { ...data, updatedBy: initialer };

  if (operation === "upsert") {
    return {
      ...args,
      create: paa(args?.create ?? {}),
      update: paa(args?.update ?? {}),
    };
  }
  if (args?.data == null) return args;
  return { ...args, data: paa(args.data) };
}

/**
 * Ny ordre, kontrakt eller produkt på en kunde gør automatisk kunden aktiv igen
 * — uden at nogen skal huske det. Samtidig glemmes et tidligere "behold aktiv",
 * så systemet spørger forfra, hvis kunden en dag mister sine produkter igen.
 */
const GENAKTIVERENDE = new Set(["Order", "Contract", "CustomerProduct"]);

/** Hvilke kunder rører denne skrivning? Læses fra resultatet, ellers fra data. */
function berorteKunder(operation: string, args: any, resultat: any): string[] {
  const fraData = (d: any) => d?.companyId ?? d?.company?.connect?.id ?? null;
  const ider: unknown[] =
    operation === "createMany"
      ? (Array.isArray(args?.data) ? args.data : [args?.data]).map(fraData)
      : [resultat?.companyId ?? fraData(operation === "upsert" ? args?.create : args?.data)];
  return [...new Set(ider.filter((x): x is string => typeof x === "string"))];
}

/** Opretter skrivningen et produkt/en kontrakt/ordre — eller genåbner den en produktlinje? */
function erGenaktiverende(model: string, operation: string, args: any) {
  if (!GENAKTIVERENDE.has(model)) return false;
  if (operation === "create" || operation === "createMany" || operation === "upsert") return true;
  return model === "CustomerProduct" && operation === "update" && args?.data?.isActive === true;
}

function lavKlient() {
  const basis = new PrismaClient();

  return basis.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          let initialer: string | null = null;
          let resultat: unknown;
          if (model && STEMPLEDE.has(model) && SKRIVNINGER.has(operation)) {
            initialer = await nuvaerendeInitialer();
            resultat = await query(initialer ? stempl(args, operation, initialer) : args);
          } else {
            resultat = await query(args);
          }

          if (model && erGenaktiverende(model, operation, args)) {
            const ider = berorteKunder(operation, args, resultat);
            if (ider.length) {
              await basis.company.updateMany({
                where: { id: { in: ider }, OR: [{ isActive: false }, { inactiveAskDismissedAt: { not: null } }] },
                data: { isActive: true, inactiveSince: null, inactiveBy: null, inactiveAskDismissedAt: null, ...(initialer ? { updatedBy: initialer } : {}) },
              });
            }
          }
          return resultat;
        },
      },
    },
  });
}

type Klient = ReturnType<typeof lavKlient>;

const globalForPrisma = globalThis as unknown as { prisma?: Klient };

/** Forbindelsen kommer fra DATABASE_URL. Én klient pr. serverinstans. */
export const db: Klient = globalForPrisma.prisma ?? lavKlient();

globalForPrisma.prisma = db;
