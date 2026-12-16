import { KlBuild } from "@/components/kl-build";
import { KlMark } from "@/components/kl-mark";
import { LiquidLens } from "@/components/liquid-lens";
import { LogoTap } from "@/components/logo-tap";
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
 * Since 2026-12-11 the header is `position: sticky; top: 0` with ZERO height,
 * not `position: fixed`. On Android Chrome the fixed bar jumped and sat half
 * off screen while the address bar showed and hid on a scroll back up (Kai,
 * on his phone). A sticky box is laid out in the document and scrolls with
 * the content on the compositor, so the address bar cannot move it. It has
 * zero height so it takes no room in the flow and the bar still floats over
 * the page exactly where the fixed one sat. It must stay a direct child of
 * <body>, with no overflow or transform on body, or it stops sticking.
 * No script touches it and nothing here may be sized in vh (use svh or dvh).
 *
 * It stays sticky on every page and phone. For one build (2026-12-15) the
 * home page in Chrome on Android pinned it to the screen bottom instead, which
 * left it one address bar below the top; Kai wanted it at the very top, sliding
 * up with the address bar (globals.css, THE BAR STAYS AT THE TOP).
 *
 * Since 2026-12-13 (Kai: "same as Darce") the brand kit's logo build plays on
 * the mark once when a page arrives and once on a tap. The pieces are the official mark's own
 * geometry, as in components/logo-build.tsx, rendered here on the server and
 * hidden until components/logo-tap.tsx flips `data-play` on the link.
 *
 * The glass, the hairline and the shadow stay. DESIGN.md permits them on
 * floating chrome, and the bar still floats over a moving figure, which is the
 * reason that exception exists.
 */
export function SiteNav() {
  return (
    <>
      {/* Since 2026-12-16 (Kai: "slight color inversion") the bar is two
          layers in the same spot: this one is the glass, and the header after
          it holds the logo and is blended by difference (`.nav-invert` in
          globals.css), so the mark and the name invert against the page seen
          through the glass. They cannot share one sticky box: a sticky box
          with a z-index is an isolated group, and a blend inside it sees only
          the box, not the page. Each layer is its own zero-height sticky
          child of <body> (rules above), so they sit exactly on top of each
          other. Both shells share one fixed height so the glass still fits
          the logo row. */}
      <div aria-hidden="true" className="site-nav pointer-events-none sticky top-0 z-50 h-0 px-3 sm:px-4">
        {/* The 12px (20px from sm) the bar floats below the top edge is this
            spacer, inside the zero-height sticky box, so the box itself
            sticks at exactly top: 0. */}
        <div className="h-3 sm:h-5" />
        <div className="nav-shell pointer-events-auto relative mx-auto h-[60px] max-w-[1080px] sm:h-[72px]">
          <div className="glass liquid-glass absolute inset-0 rounded-none">
            <LiquidLens />
          </div>
        </div>
      </div>
      <header className="site-nav nav-invert pointer-events-none sticky top-0 z-50 h-0 px-3 sm:px-4">
        <div aria-hidden="true" className="h-3 sm:h-5" />
        <div className="nav-shell nav-logo-shell relative mx-auto flex h-[60px] max-w-[1080px] items-center px-5 sm:h-[72px] sm:px-7">
          {/*
            The KL monogram and the wordmark, set separately (brand kit,
            2026-11-22): the mark is the official file, the name is live text in
            Inter. The mark's img carries the accessible name, so the text is
            hidden from screen readers to avoid "Kellert Labs Kellert Labs".
          */}
          <LogoTap
            label={SITE_NAME}
            className="pointer-events-auto relative flex w-full items-center justify-between gap-3 transition-opacity duration-200 hover:opacity-70"
          >
            <span className="nav-mark">
              <KlMark className="h-7 sm:h-8" />
              <KlBuild id="nb" />
            </span>
            <span aria-hidden="true" className="type-wordmark">
              {SITE_NAME}
            </span>
          </LogoTap>
        </div>
      </header>
    </>
  );
}
