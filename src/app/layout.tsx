import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Literata } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["SOFT", "WONK", "opsz"],
});

// A calm serif built for long reading on screens, used for the letters themselves.
const reading = Literata({
  variable: "--font-reading",
  subsets: ["latin"],
  axes: ["opsz"],
});

// Handwriting: chalk on the board, red pen in the margins.
const hand = Caveat({
  variable: "--font-hand",
  subsets: ["latin"],
});

// Google Sans Flex (SIL Open Font License), Latin subset, saved in the project.
// Google Fonts now serves this font from links that next/font/google cannot
// fetch, which failed every build. Axes: opsz 6–144, wdth 25–151, wght 1–1000, ROND 0–100.
const sans = localFont({
  src: "./fonts/GoogleSansFlex-latin.woff2",
  variable: "--font-sans",
  weight: "1 1000",
  style: "normal",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "25% 151%" }],
  adjustFontFallback: false,
  fallback: ["system-ui", "Roboto", "sans-serif"],
});

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title: "For Kakak Sha’irah",
  description: "A birthday card from the family. Open it on your birthday.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "For Kakak", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#1d3a30",
  // Declaring dark keeps Android's forced dark mode from repainting the card.
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${reading.variable} ${hand.variable} ${sans.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
