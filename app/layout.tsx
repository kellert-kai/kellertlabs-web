import type { Metadata, Viewport } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { fontVariables } from "@/app/fonts";
import { DESCRIPTOR, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  // Without metadataBase every OG image URL renders relative and every scraper
  // fails to resolve it.
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — ${DESCRIPTOR}`,
    template: `%s — ${SITE_NAME}`,
  },
  description:
    "Kellert Labs makes movement measurable on hardware people already own, without sending a body to a server. Four open research lines, one shipping product.",
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_AU",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — ${DESCRIPTOR}`,
    description:
      "A research studio for human performance. Movement, measured on the device already in the room.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  // The site is pinned dark. There is no theme toggle: the protagonist is a
  // self-lit figure, and it reads as instrumentation on graphite and as clip art
  // on paper.
  colorScheme: "dark",
  themeColor: "#08090A",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" className={fontVariables}>
      <body className="bg-void text-chalk-2 antialiased">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
