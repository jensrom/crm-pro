import { redirect } from "next/navigation";

/** Tilføj bruger åbner nu som pop-op på Brugere — gamle links sendes videre. */
export default async function NyBruger({ searchParams }: { searchParams: Promise<{ fejl?: string }> }) {
  const { fejl } = await searchParams;
  redirect(`/indstillinger/brugere?ny-bruger=1${fejl ? `&fejl=${encodeURIComponent(fejl)}` : ""}`);
}
