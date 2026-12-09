import Link from "next/link";

import { KlMark } from "@/components/kl-mark";
import { LiquidLens } from "@/components/liquid-lens";
import { SITE_NAME } from "@/lib/site";

/**
 * The navigation bar.
 *
 * A SERVER component again, and with no route links, since 2026-09-02. Both
 * facts have the same cause: the site is one page.
 *
 * It carried four route links and a `usePathname` scrollspy while the site was
 * split across ten routes. With one page there is nothing to navigate to, so
 * the links moved to the footer as anchors and the client boundary went with
 * them. The bar shipped zero JavaScript until 2026-12-08, when the liquid
 * glass lens (components/liquid-lens.tsx, about 0.6 KB) was added.
 *
 * That also settles a real collision. Measured at 1440 while the links were
 * still here: the hero figure's topmost drawn pixel sat at y=26, inside a bar
 * spanning y=20 to 74, with the head at x 840 to 942 inside the bar's 180 to
 * 1260 span. A row of links and a full-viewport figure were arguing over the
 * same band of pixels, and the figure is the one the page is about.
 *
 * Since 2026-12-06 (Kai's call) the bar is a thick hard-cornered rectangle,
 * about as tall as the darce.app bar, not a thin pill, with the mark on the
 * left and the wordmark on the right.
 *
 * Since 2026-12-08 the bar is liquid glass (`.liquid-glass` in globals.css),
 * with the lens from components/liquid-lens.tsx (after shuding/liquid-glass).
 * Since 2026-12-09 it is the same clear glass on every background (Kai), and
 * the mark and name follow the page: the mark cross-fades by `--bg` and the
 * name is `text-chalk`, which the scroll fade remaps.
 *
 * The glass, the hairline and the shadow stay. DESIGN.md permits them on
 * floating chrome, and the bar still floats over a moving figure, which is the
 * reason that exception exists.
 */
export function SiteNav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3 sm:top-5 sm:px-4">
      <div className="glass liquid-glass pointer-events-auto mx-auto flex max-w-[1080px] items-center justify-start gap-3 rounded-none px-5 py-4 sm:px-7 sm:py-5">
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
          className="flex w-full items-center justify-between gap-3 text-chalk transition-opacity duration-200 hover:opacity-70"
        >
          <KlMark className="h-7 sm:h-8" />
          <span aria-hidden="true" className="type-wordmark">
            {SITE_NAME}
          </span>
        </Link>
        <LiquidLens />
      </div>
    </header>
  );
}
