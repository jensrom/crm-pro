import { redirect } from "next/navigation";

/** Ny kontakt åbner nu som pop-op på Kontakter — gamle links sendes videre. */
export default async function NyKontakt({ searchParams }: { searchParams: Promise<{ kunde?: string; fejl?: string }> }) {
  const { kunde, fejl } = await searchParams;
  const q = new URLSearchParams({ "ny-kontakt": "1" });
  if (kunde) q.set("kunde", kunde);
  if (fejl) q.set("fejl", fejl);
  redirect(`/kontakter?${q}`);
}
