"use server";

/** Handlinger fra Cove-temaets højre kolonne. */
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { kraevSkriv } from "@/lib/auth";
import { dokNr } from "@/lib/dokumenter";

/** Noterer i logbogen, at kunden er mindet om et tilbud (mailen åbnes i mailprogrammet). */
export async function paamindTilbud(orderId: string) {
  const mig = await kraevSkriv("salg");
  const o = await db.order.findUnique({ where: { id: orderId }, select: { kind: true, number: true, companyId: true, recipientEmail: true, status: true } });
  if (!o || o.kind !== "tilbud" || o.status !== "aaben" || !o.companyId) return;
  await db.logEntry.create({
    data: {
      companyId: o.companyId,
      kind: "aftale",
      content: `Påmindelse sendt om ${dokNr(o)}${o.recipientEmail ? ` til ${o.recipientEmail}` : ""}`,
      author: mig.initials,
    },
  });
  revalidatePath(`/kunder/${o.companyId}`);
}
