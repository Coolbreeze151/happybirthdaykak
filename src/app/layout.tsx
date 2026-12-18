import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Google_Sans_Flex, Literata } from "next/font/google";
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

const sans = Google_Sans_Flex({
  variable: "--font-sans",
  subsets: ["latin"],
  axes: ["ROND", "opsz", "wdth"],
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
