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
    <header className="site-nav pointer-events-none sticky top-0 z-50 h-0 px-3 sm:px-4">
      {/* The 12px (20px from sm) the bar floats below the top edge is this
          spacer, inside the zero-height sticky header, so the header itself
          sticks at exactly top: 0. */}
      <div aria-hidden="true" className="h-3 sm:h-5" />
      <div className="glass liquid-glass pointer-events-auto mx-auto flex max-w-[1080px] items-center justify-start gap-3 rounded-none px-5 py-4 sm:px-7 sm:py-5">
        {/*
          The KL monogram and the wordmark, set separately (brand kit,
          2026-11-22): the mark is the official file, the name is live text in
          Inter. The mark's img carries the accessible name, so the text is
          hidden from screen readers to avoid "Kellert Labs Kellert Labs".
        */}
        <LogoTap
          label={SITE_NAME}
          className="flex w-full items-center justify-between gap-3 text-chalk transition-opacity duration-200 hover:opacity-70"
        >
          <span className="nav-mark">
            <KlMark className="h-7 sm:h-8" />
            <svg aria-hidden="true" viewBox="0 0 190 100" className="nav-build">
              <defs>
                <clipPath id="nb-lm"><rect x={-60} y={-60} width={145} height={200} /></clipPath>
                <clipPath id="nb-rm"><rect x={105} y={-60} width={140} height={200} /></clipPath>
                <clipPath id="nb-rl"><rect x={20} y={-60} width={225} height={200} /></clipPath>
              </defs>
              <g className="lb-drop lb-drop-mid">
                <rect className="lb-piece lb-sink lb-sink-mid" x={85} y={80} width={20} height={20} />
              </g>
              <rect className="lb-piece lb-4" x={85} y={0} width={20} height={100} />
              <g clipPath="url(#nb-lm)">
                <g className="lb-drop lb-drop-end">
                  <rect className="lb-piece lb-sink lb-sink-end" x={0} y={80} width={20} height={20} />
                </g>
              </g>
              <rect className="lb-piece lb-1" x={0} y={0} width={20} height={100} />
              <g clipPath="url(#nb-rl)">
                <polygon className="lb-piece lb-2" points="30,0 75,0 30,45" />
              </g>
              <g clipPath="url(#nb-lm)">
                <g className="lb-slide lb-slide-l">
                  <polygon className="lb-piece lb-3" points="30,55 30,100 75,100" />
                </g>
              </g>
              <g clipPath="url(#nb-rm)">
                <g className="lb-slide lb-slide-r">
                  <polygon className="lb-piece lb-5" points="115,100 160,100 160,55" />
                </g>
              </g>
              <g className="lb-drop lb-drop-end">
                <rect className="lb-piece lb-stop" x={170} y={80} width={20} height={20} />
              </g>
            </svg>
          </span>
          <span aria-hidden="true" className="type-wordmark">
            {SITE_NAME}
          </span>
        </LogoTap>
        <LiquidLens />
      </div>
    </header>
  );
}
