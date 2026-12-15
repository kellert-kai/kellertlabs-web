import type { Metadata, Viewport } from "next";

import { Analytics } from "@/components/analytics";
import { SmoothScroll } from "@/components/motion";
import { SiteFooter } from "@/components/site-chrome";
import { SiteNav } from "@/components/site-nav";
import { fontVariables } from "@/app/fonts";
import { JsonLd } from "@/lib/seo";
import { DESCRIPTOR, SITE_NAME, SITE_URL, SITE_DESCRIPTION } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  // Without metadataBase every OG image URL renders relative and every scraper
  // fails to resolve it.
  metadataBase: new URL(SITE_URL),
  title: {
    // No em or en dashes anywhere, including titles and OG strings.
    // PRODUCT.md says so and this file was the one place breaking it.
    default: `${SITE_NAME}. ${DESCRIPTOR}`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_AU",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME}. ${DESCRIPTOR}`,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
  // The KL monogram (kl-brand-assets/web/head-snippet.html). The files sit in
  // public/ at the site root; the old stick-figure icon is in old-logos/.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  // The site is pinned dark. There is no theme toggle.
  colorScheme: "dark",
  themeColor: "#08090A",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-AU" className={fontVariables} suppressHydrationWarning>
      <head>
        <JsonLd />
        {/* ANDROID HOLDS STILL FROM THE BOTTOM (Kai, 2026-12-15). Android
            Chrome hides its address bar at the TOP of the screen, so in
            Chrome on Android the hero words, the wallpaper and the hero's top bar are
            pinned to the screen's bottom edge, which never moves
            (globals.css). iPhone Safari folds its bar at the BOTTOM, so
            there the old top pinning is the one that holds still. Set here,
            before the first paint, so nothing jumps when the page wakes.
            suppressHydrationWarning on <html> is for this attribute. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var u=navigator.userAgent;if(/Android/.test(u)&&/Chrome\\//.test(u)&&!/Firefox/.test(u)&&matchMedia("(scripting: enabled)").matches)document.documentElement.dataset.anchor="bottom"})()`,
          }}
        />
        {/* Without JS the IntersectionObserver never fires, so every reveal
            would stay at opacity 0 and the page would render blank. */}
        <noscript>
          <style>{`.reveal,.mask-line{opacity:1!important;transform:none!important;clip-path:none!important}`}</style>
        </noscript>
      </head>
      <body className="bg-void text-chalk-2 antialiased">
        {/*
          One page, three words, and the footer. Everything that used to be
          here, the camera demonstration, the register, the quotations, the
          statue, the wordmark, was removed on 2026-09-09 at Kai's call; the
          working tree from that morning is archived beside the repo.
        */}
        <a href="#main" className="skip-link">
          Skip to content
        </a>
          <SmoothScroll />
          <SiteNav />
          {children}
          <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
