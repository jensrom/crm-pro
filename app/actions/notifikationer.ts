"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { kraevBruger } from "@/lib/auth";

/** Markér notifikationer som læst for den, der er logget ind. */
export async function markerLaest(noegler: string[]) {
  const mig = await kraevBruger();
  const rene = [...new Set(noegler.filter((n) => typeof n === "string" && n.length > 0 && n.length < 200))].slice(0, 200);
  if (!rene.length) return;
  await db.notifikationLaest.createMany({ data: rene.map((noegle) => ({ userId: mig.id, noegle })), skipDuplicates: true });
  revalidatePath("/", "layout");
}
