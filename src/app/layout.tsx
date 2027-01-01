import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NavigationFeedback } from "@/components/site/NavigationFeedback";
import "./globals.css";

// Inter lives in the repo so the build never depends on Google Fonts.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

/* Accented letters outside Portuguese; downloaded only when a page uses them. */
const interExt = localFont({
  src: "./fonts/inter-latin-ext.woff2",
  weight: "100 900",
  variable: "--font-inter-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

// CI passes unset variables as "", so treat empty/invalid values as missing.
function resolveSiteUrl(): URL {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  try {
    if (raw) return new URL(raw);
  } catch {
    // fall through to the local default
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveSiteUrl(),
  title: "Entrar — Ingresso Livre",
  description:
    "Acesse sua conta na Ingresso Livre com WhatsApp e PIN de 4 dígitos, e-mail ou Google para finalizar a compra de ingressos.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${interExt.variable}`}>
      <body>
        <NavigationFeedback />
        {children}
      </body>
    </html>
  );
}
