import { cookies } from "next/headers";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { MobilNav } from "@/components/layout/MobilNav";
import { RulTilAktiv } from "@/components/ui/rul-til-aktiv";
import { SletRetProvider } from "@/components/ui/slet-ret";
import { CoveSkal } from "@/components/cove/CoveSkal";
import { HoejreKolonne } from "@/components/cove/HoejreKolonne";
import { hentIndstillinger } from "@/lib/analysis";
import { kraevBruger } from "@/lib/auth";
import { kanLaese, kanSkrive } from "@/lib/roller";
import { db } from "@/lib/db";
import { anvendPlanlagtePriser } from "@/lib/katalog";
import { gyldigBaggrund, gyldigStyrke, moensterCss } from "@/lib/baggrunde";
import { COVE_KIKS, TEMA_KIKS, gyldigtTema, laesCoveValg } from "@/lib/tema";
import { hentAarsmaal, hentSidebjaelke, hentSignaturer } from "@/lib/cove";
import { hentInaktivForslag } from "@/lib/inaktive";
import { hentNotifikationer } from "@/lib/notifikationer";
import { InaktivForslagDialog } from "@/components/kunder/InaktivForslag";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // Prisændringer med en dato der nu er nået, lægges over på licenserne.
  try {
    await anvendPlanlagtePriser();
  } catch {
    /* må aldrig vælte layoutet */
  }

  const kiks = await cookies();
  const tema = gyldigtTema(kiks.get(TEMA_KIKS)?.value);

  const [bruger, i, hotAntal] = await Promise.all([
    kraevBruger(),
    hentIndstillinger(),
    db.company.count({ where: { isActive: true, isHot: true } }),
  ]);
  // Kunder uden aktive produkter: en admin bliver spurgt, om de skal sættes inaktive
  const [inaktivForslag, notifikationer] = await Promise.all([
    bruger.erAdmin ? hentInaktivForslag().catch(() => []) : Promise.resolve([]),
    hentNotifikationer(bruger).catch(() => []),
  ]);
  const forslag = inaktivForslag.length > 0 && <InaktivForslagDialog forslag={inaktivForslag} />;
  const brand = { subtitle: i.brandSubtitle, markText: i.brandMarkText, logo: i.brandLogo };
  const omraader = { salg: kanLaese(bruger.ret.salg) };
  const indhold = <SletRetProvider admin={bruger.erAdmin} superadmin={bruger.erSuperAdmin}>{children}</SletRetProvider>;
  const mobilNav = (
    <MobilNav brand={brand} hotAntal={hotAntal} visIndstillinger={bruger.ret.indstillinger} omraader={omraader} bruger={bruger} />
  );

  // ---------- Cove: svævende glasvindue (standard) ----------
  if (tema === "cove") {
    const [aarsmaal, signaturer, sidebjaelke] = await Promise.all([
      hentAarsmaal(),
      omraader.salg ? hentSignaturer() : Promise.resolve({ antal: 0, raekker: [] }),
      hentSidebjaelke(),
    ]);
    return (
      <>
        <CoveSkal
          brand={brand}
          bruger={{ initials: bruger.initials, name: bruger.name }}
          omraader={omraader}
          visIndstillinger={bruger.ret.indstillinger}
          hotAntal={hotAntal}
          sidebjaelke={sidebjaelke}
          valg={laesCoveValg(kiks.get(COVE_KIKS)?.value)}
          hoejre={
            <HoejreKolonne
              aarsmaal={aarsmaal}
              signaturer={signaturer}
              kanJustere={bruger.ret.indstillinger}
              kanPaaminde={kanSkrive(bruger.ret.salg)}
            />
          }
          notifikationer={notifikationer}
          mobilTop={<AppTopbar bruger={bruger} maerke={{ logo: i.brandLogo, tekst: i.brandMarkText }} utenOpdatering notifikationer={notifikationer} />}
          mobilNav={mobilNav}
        >
          {indhold}
        </CoveSkal>
        <RulTilAktiv />
        {forslag}
      </>
    );
  }

  // ---------- Det nordiske design (lyst eller mørkt) ----------
  return (
    <div className="min-h-screen">
      {/* Appens baggrund: svagt mønster under glasset (Indstillinger → Udseende) */}
      <div
        id="app-baggrund"
        aria-hidden
        data-mobil={i.bgMobile ? "ja" : "nej"}
        style={{
          ["--app-moenster" as string]: moensterCss(gyldigBaggrund(i.bgPattern), i.updatedAt?.getTime()),
          ["--app-styrke" as string]: gyldigStyrke(i.bgStrength) / 100,
        }}
      />
      <AppSidebar brand={brand} hotAntal={hotAntal} visIndstillinger={bruger.ret.indstillinger} omraader={omraader} />
      <div className="lg:pl-[var(--sidebar-width)]">
        <AppTopbar bruger={bruger} maerke={{ logo: i.brandLogo, tekst: i.brandMarkText }} notifikationer={notifikationer} />
        <main className="px-4 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))] sm:px-5 sm:pt-5 lg:p-7 animate-in">{indhold}</main>
      </div>
      <RulTilAktiv />
      {mobilNav}
      {forslag}
    </div>
  );
}
