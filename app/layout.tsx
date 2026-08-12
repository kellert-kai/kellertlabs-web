import type { Metadata, Viewport } from "next";

import { Analytics } from "@/components/analytics";
import { SmoothScroll } from "@/components/motion";
import { SiteFooter, SiteNav } from "@/components/site-chrome";
import { PageFx } from "@/components/vignettes/page-fx-mount";
import { fontVariables } from "@/app/fonts";
import { JsonLd } from "@/lib/seo";
import { DESCRIPTOR, SITE_NAME, SITE_URL } from "@/lib/site";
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
    title: `${SITE_NAME}. ${DESCRIPTOR}`,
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
      <head>
        <JsonLd />
        {/* Without JS the IntersectionObserver never fires, so every reveal
            would stay at opacity 0 and the page would render blank. */}
        <noscript>
          <style>{`.reveal,.mask-line{opacity:1!important;transform:none!important;clip-path:none!important}.ledger-line{transform:scaleX(1)!important}`}</style>
        </noscript>
      </head>
      <body className="bg-void text-chalk-2 antialiased">
        {/*
          THESIS: a studio that publishes what would prove it wrong. Refuses the
            capability-block page every studio site ships.
          OWN-WORLD: chalk on graphite, achromatic. Colour is reserved for
            evidence: the DARCE plate and the live figure, nothing else.
            Archivo expanded against DARCE's condensed Anton.
          STORY: this person measures movement, is honest about what is not
            built, and just demonstrated it on the visitor's own body.
          FIRST VIEWPORT: ledger rule of facts, full-bleed four-line headline,
            animated figure overlapping it from the right. No CTA: there is
            nothing to convert to.
          FORM: the lab logbook. Extension of an established world.
          FINISH: unreviewed and undocumented is unfinished; this build ends
            with the finish review, the verdict, and DESIGN.md.
        */}
        <a href="#main" className="skip-link">
          Skip to content
        </a>
          <SmoothScroll />
          <SiteNav />
          {children}
          <div className="mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)]">
            <SiteFooter />
          </div>
        {/* The two page-wide effects, both fixed overlays and both decoration:
            the figure that walks down the page with the reader, and the
            measured mark left wherever they click. Last in the body so they
            paint over the page without a stacking context of their own, and
            behind one lazy boundary so neither costs the entry anything but
            this mount. */}
        <PageFx />
        <Analytics />
      </body>
    </html>
  );
}
