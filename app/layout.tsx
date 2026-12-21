import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import "./cove.css";
import { TEMA_KIKS, gyldigtTema, temaKlasser } from "@/lib/tema";

export const metadata: Metadata = {
  title: "CRM-Pro",
  description: "Kunder, licenser, pipeline og ordrer i ét CRM.",
  applicationName: "CRM-Pro",
  appleWebApp: { capable: true, title: "CRM-Pro", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

// Mobil: fuld skærmbredde, ind under notch/hjem-linje (safe-area håndteres i layoutet),
// og en browserlinje der matcher baggrunden i både lys og mørk tilstand.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eff0f1" },
    { media: "(prefers-color-scheme: dark)", color: "#26211e" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Temaet sættes på <html> før siden tegnes (Cove er standard) — se lib/tema.ts
  const tema = gyldigtTema((await cookies()).get(TEMA_KIKS)?.value);
  return (
    <html lang="da" className={temaKlasser(tema) || undefined} data-tema={tema} suppressHydrationWarning>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
