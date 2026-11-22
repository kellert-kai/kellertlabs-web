import Link from "next/link";

import { KlMark } from "@/components/kl-mark";
import { PRODUCT, SITE_NAME } from "@/lib/site";

/**
 * The navigation bar.
 *
 * A SERVER component again, and with no route links, since 2026-09-02. Both
 * facts have the same cause: the site is one page.
 *
 * It carried four route links and a `usePathname` scrollspy while the site was
 * split across ten routes. With one page there is nothing to navigate to, so
 * the links moved to the footer as anchors and the client boundary went with
 * them. The bar now ships zero JavaScript.
 *
 * That also settles a real collision. Measured at 1440 while the links were
 * still here: the hero figure's topmost drawn pixel sat at y=26, inside a bar
 * spanning y=20 to 74, with the head at x 840 to 942 inside the bar's 180 to
 * 1260 span. A row of links and a full-viewport figure were arguing over the
 * same band of pixels, and the figure is the one the page is about.
 *
 * The glass, the hairline and the shadow stay. DESIGN.md permits them on
 * floating chrome, and the bar still floats over a moving figure, which is the
 * reason that exception exists.
 */
export function SiteNav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3 sm:top-5 sm:px-4">
      <div className="glass pointer-events-auto mx-auto flex max-w-[1080px] items-center justify-between gap-3 rounded-full border border-white/10 px-3 py-2 shadow-[0_10px_44px_-14px_rgba(0,0,0,0.8)] sm:px-5 sm:py-2.5">
        {/*
          The KL monogram and the wordmark, set separately (brand kit,
          2026-11-22): the mark is the official file, the name is live text in
          Inter. The mark's img carries the accessible name, so the text is
          hidden from screen readers to avoid "Kellert Labs Kellert Labs".
        */}
        <Link
          href="/"
          prefetch={false}
          aria-label={SITE_NAME}
          className="flex shrink-0 items-center gap-3 text-chalk transition-opacity duration-200 hover:opacity-70"
        >
          <KlMark className="h-6" />
          <span aria-hidden="true" className="type-wordmark">
            {SITE_NAME}
          </span>
        </Link>

        {/*
          The product link, in the slot where darce.app puts its CTA. This
          site has no conversion goal and never gets a capture mechanism, so a
          product link is the only thing that can honestly sit here. It opens
          a new tab like every link that leaves the site (Kai, 2026-09-11), with
          noopener but not noreferrer, so darce.app still sees where a visit
          came from. The note is normal-case because .type-label uppercases,
          and a screen reader may spell out a word it hears in capitals.
        */}
        <a
          href={PRODUCT.href}
          target="_blank"
          rel="noopener"
          className="type-label inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full bg-chalk px-4 text-void transition-colors duration-200 hover:bg-white"
        >
          {PRODUCT.name}
          <span aria-hidden="true" className="text-[0.9em] leading-none">
            &#8599;
          </span>
          <span className="sr-only normal-case"> (opens in a new tab)</span>
        </a>
      </div>
    </header>
  );
}
