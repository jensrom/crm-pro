import { redirect } from "next/navigation";
import { UnderMenu } from "@/components/layout/UnderMenu";
import { kraevBruger } from "@/lib/auth";

/**
 * Indstillinger i to lag:
 *   forretningsopsætning (Katalog, Salg, Dokumenter) — Administrator og Superadministrator
 *   systemindstillinger (Generelt, Brugere, Whitelabel, Udseende, Eksport) — kun Superadministrator
 * Hver systemside tjekker selv, så et direkte link heller ikke slipper igennem.
 */
const SYSTEM = [
  { href: "/indstillinger", label: "Generelt" },
  { href: "/indstillinger/brugere", label: "Brugere" },
  { href: "/indstillinger/whitelabel", label: "Whitelabel" },
  { href: "/indstillinger/udseende", label: "Udseende" },
];
const OPSAETNING = [
  { href: "/indstillinger/katalog", label: "Katalog" },
  { href: "/indstillinger/salg", label: "Salg" },
  { href: "/indstillinger/dokumenter", label: "Dokumenter" },
];
const EKSPORT = [{ href: "/indstillinger/eksport", label: "Eksport" }];

export default async function IndstillingerLayout({ children }: { children: React.ReactNode }) {
  const mig = await kraevBruger();
  if (!mig.ret.indstillinger && !mig.ret.opsaetning) redirect("/ingen-adgang");
  const punkter = mig.ret.indstillinger ? [...SYSTEM, ...OPSAETNING, ...EKSPORT] : OPSAETNING;

  return (
    <div className="flex flex-col gap-5">
      <UnderMenu punkter={punkter} />
      {children}
    </div>
  );
}
