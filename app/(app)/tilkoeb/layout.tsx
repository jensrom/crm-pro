import { kraevLaes } from "@/lib/auth";
import { UnderMenu } from "@/components/layout/UnderMenu";
import { LICENS_FANER } from "@/components/layout/navigation";

/** Licenser & tilkøb: to faner under ét menupunkt. Kræver mindst læseadgang til salg. */
export default async function Layout({ children }: { children: React.ReactNode }) {
  await kraevLaes("salg");
  return (
    <div className="flex flex-col gap-5">
      <UnderMenu punkter={LICENS_FANER} />
      {children}
    </div>
  );
}
