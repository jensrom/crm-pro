const udvikling = process.env.NODE_ENV !== "production";

/**
 * Sikkerheds-headere på alle svar.
 * - CSP: kun egne scripts/billeder + Google Fonts (globals.css). Next kræver
 *   inline-scripts til hydrering; eval kun lokalt i udvikling.
 * - Ingen indlejring i fremmede sider (clickjacking), ingen MIME-sniffing,
 *   ingen henvisning til fremmede sider, intet kamera/mikrofon/position.
 * - CRM'et skal aldrig i søgemaskiner.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${udvikling ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(udvikling ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const SIKKERHEDSHEADERE = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SIKKERHEDSHEADERE }];
  },
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },

  // Filboksen uploader via en almindelig server action. Vercel-funktioner tager
  // højst 4,5 MB pr. request, så grænsen sættes lidt under (se lib/filer.ts).
  experimental: {
    serverActions: {
      bodySizeLimit: "4.5mb",
    },
  },
};

export default nextConfig;
