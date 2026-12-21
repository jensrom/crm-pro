"use server";

/** Brugerens udseende (Cove / Nordisk lys / Nordisk mørk). */
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { kraevBruger } from "@/lib/auth";
import { TEMA_KIKS, gyldigtTema } from "@/lib/tema";

const ET_AAR = 60 * 60 * 24 * 365;

/** Gemmer temaet på brugeren og i cookien, så det følger med på alle enheder. */
export async function vaelgTema(tema: string) {
  const mig = await kraevBruger();
  const t = gyldigtTema(tema);
  await db.user.update({ where: { id: mig.id }, data: { uiTheme: t } });
  (await cookies()).set(TEMA_KIKS, t, { path: "/", sameSite: "lax", maxAge: ET_AAR });
  revalidatePath("/", "layout");
}
