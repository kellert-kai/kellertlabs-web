@AGENTS.md

# kellertlabs.com (studio site)

The site for Kellert Labs Pty Ltd (ACN 701 212 213, registered 2026-08-08), the
parent studio of DARCE. **Since 2026-09-09 it is one page that says three
words, Motivation, Discipline, Obsession, and a footer**, plus the legal
centre. Kai's call. The camera demonstration, the research register, the
quotations, the plates, the statue and the wordmark were all removed that day;
the tree from that morning, with the old versions of this file, DESIGN.md and
PRODUCT.md, is archived at `../backups/web-before-three-words-2026-09-09-1846.tgz`.

**This site has no conversion goal.** No forms, no waitlist, no newsletter, no
lead capture, no CTA. Never add a capture mechanism.

The `@AGENTS.md` import carries the Next.js 16 warning: this version differs from
training data, read `node_modules/next/dist/docs/` before writing framework code.

## Stack

Next.js 16.3.0 App Router, React 19.2.4, Tailwind v4 (`@tailwindcss/postcss`, no
`tailwind.config`, tokens in the `@theme` block in `app/globals.css`),
TypeScript strict, lenis, `@vercel/speed-insights`. No framer-motion, no
MediaPipe, no three.js: all three have been removed after measurement or by
decision, and none should come back without a reason written here.
Repo `kellertlabs-web`, branch `main`. Constants in `lib/site.ts`.

## Commands

```bash
npm run dev     # port 3001, deliberately not 3000, so darce-web can run alongside
npm run build   # next build AND the gate. Vercel runs this, so the gate runs on deploy.
npm run gate    # the gate alone, against an existing .next
npm run lint
npm run check   # lint + build. Run before any commit.
npm run og      # regenerate app/opengraph-image.png from /dev/og, dev server up
```

No tests and no test runner, deliberately. Verification is `npm run check` plus
a render check; use `scripts/shot.mjs` for real pixels, the preview pane cannot
be trusted for anything gated on visibility.

## The gate (do not weaken)

`scripts/assert-budget.mjs` walks every prerendered `.next/server/app/**/*.html`
(the ground truth for what a browser fetches; Next's manifests are not stable
across versions), skipping internals and `/dev/*`, and fails if any route's
initial JavaScript exceeds **125 KB brotli** (noModule polyfill excluded) or
its images exceed **150 KB raw** or reference a file that is not on disk. It
is inside `build` on purpose: Vercel runs `npm run build`, so it runs on deploy.
If it fails, find out what was added; do not raise the number.

## The page

`app/page.tsx` renders `WORDS` from `lib/site.ts` as one h1 in
`.type-display-1`, server-rendered and settled (it is the LCP element). Every
display line is measured before it ships: a hidden span in the class at
`font-size:100px` after `document.fonts.ready`, width / 100, against the
binding line the clamp in `globals.css` was solved for (8.46em; "Motivation"
is 7.18em). The OG image is a picture and does not follow a string edit: after
changing `WORDS` or `DESCRIPTOR`, edit nothing else and run `npm run og`.

## The page, and the scroll

`app/page.tsx` renders `WORDS` from `lib/site.ts` as one real h1, with a
canvas over it (`components/words-canvas.tsx`) that paints the same words out
of the KL mark's pieces.

**BLOCK LETTERS (2026-12-15, Kai: "fix all these letters, how they're changing
shape ... make all the letters symmetrical ... Perfectly built. And make sure
all the small shapes discard on their own").** Every word a canvas draws (the
three opening words, the section titles, KELLERT) is set in ONE hand built
alphabet, `lib/block-font.ts`: each letter written as rows of characters on a
module grid, 5 modules tall, strokes one module, one module between letters,
and each module is the mark's square or one of its four right triangles
(`lib/logo-shapes.ts`). It replaced the Archivo bitmasks and their baker
(`lib/words.ts`, `scripts/make-word-masks.mjs` and the masks in
`lib/titles.ts` and `lib/wordmark.ts`, all removed), which rasterised a font
onto about six rows of cells and picked each cell's piece by a hash. Rules:

- **A word in a canvas is `layoutWord(text)` and nothing else.** No masks, no
  sampling, no coarsening, no hashed choice of piece. A new title is a line in
  `lib/titles.ts`; a new LETTER is drawn by hand in `lib/block-font.ts`.
- **Symmetry is exact, module for module, triangles mirrored**: A H I M O T U
  V Y left to right, B C D E H I K O top to bottom, S and N on a half turn.
  Check any edited letter against those lists; there is no test runner.
- **One geometry at every moment.** The zoom of OBSESSION traces the same
  pieces by the same `tracePiece` as the resting word, only larger, about the
  centre of one square in the middle S's middle stroke, and ends white
  because that square outgrows the screen. Never add a solid pass, a swap to
  rectangles or a second grid: that swap is the shape change Kai saw.
- **Every piece leaves on its own.** Own hashed direction, distance, spin and
  delay, filled individually. Never draw a scattering word per letter or per
  row, and never share a throw between pieces.
- **The module is a whole number of DEVICE pixels** and every origin is
  snapped to one, so all pieces and gaps match (the plaid of 2026-09-10 came
  from a fractional pitch). The opening words fit the measure in `.words h1`
  (88% of the shell below lg, 42% above); the canvas reads that font size
  back times 7.18, so the 7.18 in globals.css and `EM_WIDE` must agree. A
  360px phone gets a 5px module.

The red strike is the mark's bar, one length per module, so it comes apart
and scatters with the word.

**Since 2026-12-09 (Kai) the h1 never paints when script is on**: the solid
words then a cut to the dots read as a glitch on a phone, so the cells fade in
once drawn and the h1 shows only without script or if the canvas has not
arrived after 3s (`@media (scripting: enabled)` in globals.css). The h1 is
still in the document and the accessibility tree, but it is no longer the
LCP element. **A finger drags the cells too** (words and the KELLERT
wordmark): passive touch events, since pointer events cancel once a drag
becomes a scroll.

On scroll, MOTIVATION and DISCIPLINE scatter and fade, OBSESSION zooms until
its MIDDLE letter, the middle S, fills the screen white, and the palette
follows. A pointer crossing the words scatters them too, on the
wordmark's recipe and its constants, composing with the scroll. **The push is
measured from where a cell is DRAWN, scroll throw included**, or a cursor
through the drifting cloud does nothing while the empty space the word left
stirs cells far away (fixed 2026-09-10). The KELLERT
wordmark (`components/wordmark*.tsx`, restored
2026-09-09) and the footer sit on the white page. One number, `--p`, from
`components/scroll-fade.tsx`; the ranges live in `lib/timeline.ts`; the
token remap on `html` is unlayered on purpose so it beats Tailwind's
`@layer theme`. Reduced motion: static cells, graphite page, no paints.
Details in `DESIGN.md`, Motion.

## Products (added 2026-12-09)

Straight after the three words (Kai): `components/products-section.tsx`, data
`PRODUCTS` in `lib/site.ts`, worded only from each product's live site. Just
the heading "Products" (no subtitle, no ledger rule, Kai), then one rounded
tile per product IN THAT PRODUCT'S OWN COLOURS, linking out (new tab): DARCE
in its red #B91F00, Ekho in heyekho.com's #0E0F0C, cream #F4EEDC and sage
#7FC29B. "Show it" (Kai, 2026-12-15): each card states its core feature and
draws it in HTML and CSS, no screenshots. DARCE: "Film a round. Get the
breakdown." with a position timeline, playhead, key moments and the fix line
(plays once). Ekho: a voice wave with "Speak freely. Ekho keeps up." arriving
word by word on a 6.2s loop. Started by Reveal's data-inview, no new client
JS; reduced motion shows the finished drawing. Logos are each product's own
files in `public/products/` (the darce-*.avif screens are no longer used). Product colours are the recorded exception to the one-colour rule
(DESIGN.md, Colour). Without reduced motion the section rides up over
the white tail of the pinned stage (`margin-top: -50svh`) and pins the white
page's palette, so there is no blank white screen after the zoom.

`/story` (Kai, linked under Company in the footer) holds only facts already on
the record until Kai writes the story; never write it for them. Footer links
show their arrow and slide on press on touch screens, held 350ms after lift.

## The Library (added 2026-09-19)

Between the three words and the KELLERT wordmark, on the white page: thirteen
books Kai recommends, as a CENTRED SHELF (`components/library-section.tsx`,
`components/book.tsx`, data in `lib/library.ts`, cover sizes in
`lib/covers.json`). Every book stands spine out, touching its neighbours, in
real colour, with title and author printed up the spine
(`text-orientation: sideways`, or Chrome sets the apostrophe in CAN'T
upright). Each is a CSS 3D box shaped like ITS OWN cover (`--aspect` from
covers.json, never a shared crop) and as THICK AS ITS PAGE COUNT
(`--t = max(20px, pages * 0.00045 * --w + 3px)`), CLOSED on all six sides:
`.book-top`/`.book-bottom` and the fore edge are paper framed by board
edges in `--spine`, overlap their neighbours 0.5px so a tilted book shows no
seam, and hide their backfaces, or at rest they paint a hairline over the
spine's top edge (2026-09-19, Kai: the tilted books looked hollow). At rest the box is
`translateZ(-w/2) rotateY(90deg)` so the spine sits in the shelf plane;
hover or focus turns it to the cover, grows it 1.08 from its base and widens
the slot to the cover plus about 28px clear each side, so it stands out of the
row while neighbours slide aside, the one recorded layout animation (DESIGN.md,
Motion and Banned). Under a mouse the cover also TILTS TOWARD THE POINTER:
`components/book-flight.tsx` writes `--tilt-x`/`--tilt-y` (up to 25deg, the
corner under the pointer goes away, centre is flat) on the li from a
rAF-throttled pointermove, and `.shelf-tilt`, a wrapper round the book, eases
them with a transition, so it follows softly and settles flat on leave.
Nothing runs when no book is hovered (`getAnimations()` is 0), and never
under reduced motion. Each
book has its own `perspective` on `.shelf-slot`: a shared one would need
preserve-3d on every ancestor, which makes each slot the containing block.

**When the shelf is wider than the screen** (a phone, today) `.shelf-scroller`
is a native horizontal scroller running to the screen edges, so a swipe or
trackpad moves it (`data-lenis-prevent-horizontal` keeps Lenis off sideways
gestures), and `components/shelf-drift.tsx` drifts it slowly left and right
(18 px/s) while nobody touches it: paused by a pointer resting on it (mouse
only; touch has no reliable pointerleave), by any touch, wheel, key or focus
for 4 s, by an open book, off screen, in a hidden tab, and never under
reduced motion. It costs 0.4 KB of JS. The caption and hint live on
`.shelf-wrap`, outside the scroller, so its clipping never reaches them.

**A click OPENS THE BOOK IN PLACE**, as progressive enhancement. The
fallback is pure CSS: each book is a `<button popoverTarget>` and its open
state a native `popover="auto"` (Esc, the scrim and the close button close
it), staged by `@starting-style` and transition delays: the book arrives
spine first and turns to face the reader (`.spread-turn`), the cover swings
open while the spread recentres (`.cover`, `.spread`), then the book's
pages flick over, blurred (`.leaf`, pure gradients, never real text; `6 +
pages / 48` of them clamped 8 to 24, so 8 for The Art of War and 23 for The
Snowball, starting close together and slowing as they settle), and the real
text of both pages fades in together once the last leaf has finished fading
off the left one (2026-09-19, Kai: only the
resting pages carry clear text). Each page's text is revealed by
fading a blank `.page-veil` twin over it, never by animating inside the
scroller, which would leave it composited and a shade lighter. Closing plays cover
and turn backwards; `display` and `overlay` transition as `allow-discrete` so
the popover stays up until it finishes (`place-items` lives on the base
`.book-open`, not `:popover-open`, or the book jumps to the corner while it
is held up closing).

**With script, the book FLIES OUT OF ITS SHELF SPOT AND BACK**
(`components/book-flight.tsx`, about 1.3 KB). It takes the click (so Enter
and Space work too), marks the li `data-open` (the slot keeps its turned,
widened pose and the shelf book is hidden, so nothing behind the scrim moves),
adds `is-flying` to the popover (no spine turn) and animates `.spread-fly`, a
wrapper round `.spread`, from exactly over the shelf cover to rest at ONE
UNIFORM SCALE, carrying the pointer tilt, 550ms. On close (`beforetoggle`,
so any way of closing) the cover shuts and the spread recentres (700ms),
then it re-measures the shelf and flies back; on landing the copy hides and
`data-open` goes in the same frame. Below 48rem the closed book is wider than
the cover, so the cover sits whole on a board in its spine colour
(`object-fit: contain`) and the flight clips to the cover at the shelf end;
the swing waits for the flight there. Drift pauses while a book is out.
Reduced motion: no flight, no tilt. Every moving plane carries its own
translateZ so none share a depth. Below 48rem it opens top to bottom
(rotateX). `data-lenis-prevent` and
`html:has(.book-open:popover-open, .shelf-item[data-open]){overflow:hidden}`
hold the page still until the book has landed (Lenis scrolls by script and
ignores that, so `open-book-scroll.tsx` also keeps the wheel from it
during the flight back), and
`components/open-book-scroll.tsx` makes a wheel anywhere over the spread
scroll a page of the book, never the page behind; ctrl+wheel passes through
for zoom.

**TWO PAGES, AND DEPTH FROM LIGHT (2026-09-20, Kai's three calls).**
The LEFT page carries the title, the author, the `year · pages` line and the
WHOLE summary; the RIGHT page carries KEY IDEAS and the ideas, and nothing
else. The left page is the inside of the front board: `.cover-back` is the
board in `--spine`, and `.page-left` is the paper on it. **Both pages are
FLUSH in their own half and exactly the same size** (`.page-left` is
`inset: 0` on `.cover-back`, which is the left half): the left page was set
in by a `--pad` board square the right page had no answer to until
2026-09-20, when Kai said the pages were different sizes. The board now reads
only as `.spread-board` round the whole spread, the fold stays tight, and
every `.leaf`, which is a full half, matches both pages with no strip of
board appearing at the reveal. The left page still renders 0.17% larger,
since its plane is the cover's `translateZ(4px)` under a 2400px perspective;
that is under a pixel per edge and it is the front board standing proud,
not a size difference. The endpaper that stood there for a few hours on 2026-09-20 is gone,
and so is the older `page-ink` fade. The dialog's name comes from
`.page-title`, which is on the left page, so `.cover-back` must NOT be
`aria-hidden`. **The cover comes FIRST in the DOM inside `.spread-turn`**,
before `.page-right`, so the tab runs close button, left page, right page;
nothing in the rendering depends on that order, since every plane carries its
own translateZ. Both pages are `tabIndex={0}` scrollers with the focus ring
drawn inside the paper, each scrolls on its own, and neither is meant to fit
without scrolling on a phone. `open-book-scroll.tsx` scrolls the page the
pointer is over and, when that page is already at that end, the OTHER page of
the same book.

**The reveal waits for the leaves.** The last leaf fades over 300ms while it
finishes its turn, so it is still lying over the LEFT page after the others
have gone. `--reveal-at` (on `.spread`) therefore starts both veils 240ms
after `--flick-end`, once it has gone. Lifting them with it cleared the right
page faster than the left, which is exactly the frame this reveal must never
show; verified by CDP frame, 2026-09-20.

The depth is LIGHT, not decoration, and it is the one recorded shadow
exception on this site (`DESIGN.md`, Chrome). Four things, all CSS: a
**bowed gutter** at each page's fold, a tight fold line plus a radial gradient
that reaches furthest into the paper at mid height and narrows toward the
corners, never a flat band; the **paper set down inside its board**, an inner
shadow on all four edges of every `.page` and `.page-veil` with
`.spread-board` showing round the spread in `--spine`, proud at the fore
edges and lit at the head; a **grain**, one 140px `feTurbulence` tile as a
`--grain` data URI, no file and no request; it is only ever a static
background, never itself animated, and the surfaces carrying it only move by
transform or fade by opacity (the veil does both), so it rasterises once and
costs no frame. And a **strong type scale**, the same on both pages.
**A veil must stay its page's exact twin**: geometry, background and inner
shadow all come from rules shared with the page (`.page-right, .veil-right`,
`.page-left, .veil-left`), never a second copy, and the narrow block must not
re-declare `background` on a veil alone or the grain and the fold shading pop
into being as it lifts. Below 48rem all
of this turns with the fold: the left page is the TOP half, the right page
the bottom, and each gutter bows across instead of down. The phone spread stays
at `min(80svh, 780px)` with `margin-top: 48px`; taller reaches the close
button on a short phone and buys only a few per cent of reading height.

Covers: `node scripts/make-covers.mjs` writes AVIF at 640px wide in each
cover's own proportions, from high resolution flat scans in
`scripts/cover-sources/` (1400px and up; Open Library's large images are
about 330px and were blurry on retina), and writes `lib/covers.json`. The
three $100M scans are later printings of Kai's designs; a scan of his own
copies would match exactly. **The gate now has TWO image budgets per route:
first load 150 KB (unchanged) and lazy 450 KB** (images marked
`loading="lazy"`, which only fetch as the reader nears them; added
2026-09-19 for these covers, 355 KB today). It also counts an image URL once
per route, since the open book reuses the shelf's cover. The Art of War's
`pages` is still another edition's 72 until Kai reads his ISBN off the back.
Every summary passed an adversarial fact check on 2026-09-19; a new book
needs the same. Hover, popovers, the swing, the drift and swipes need real
CDP input events to verify.

SHELF POLISH (2026-12-14, Kai: "keep the current design with the 3d, we just
need to improve the look of it"). Spines are lit as a rounded back (dark into
each board, an off-centre highlight, a fall from head to tail) and carry a
pair of fine head and tail bands in `--spine-ink`, all light ON the drawing of
the book, nothing cast onto the shelf, which stays flat. The minimum
thickness went from 16px to 20px and the spine title's floor from 7px to 8px,
so the thin books read. The hint under the shelf speaks to the device:
"Point at a spine… Click to open it." under a mouse, "Tap a book to open it.
Swipe the shelf for more." under `(hover: none)`.

SHAPE FIELD WALLPAPER (2026-12-14, Kai picked "Shape field", then the denser "Tight field" draft): a fixed canvas behind the home page, mounted after <main> so it paints over the hero's white fill (components/shape-field.tsx, lazy via shape-field-mount.tsx, so it adds almost nothing to initial JS). One shape per cell from the mark's parts (1:5 bar, its three right triangles, the half-ink square), about 24 cells across a phone, 13 to 22px. Ink follows --bg. Each new section (hero, Products, Library, wordmark) crossing mid-screen sends a wave in the scroll direction that turns every shape a quarter turn, and they stay turned; still under reduced motion. z-index 0, under the white zone (z 1); .site-footer is positioned so the footer stays clear. Recorded exception to the no-texture rule in DESIGN.md; the mark files themselves are untouched.

## The KL monogram (added 2026-11-22)

The brand mark is the KL block monogram from `../kl-brand-assets` (read its
README). Used as files, never recoloured, redrawn or stretched; the full stop
stays at 50%. `components/kl-mark.tsx` stacks the two official files,
`public/logo/kl-mark-light.svg` and `kl-mark-dark.svg`, and cross-fades them
by `--bg`, so the mark follows the scroll fade from graphite to chalk without
ever being a recolour. It sits in the nav (24px) and the footer (40px). The
wordmark beside it is live text, "KELLERT LABS" in **Inter 600**
(`.type-wordmark`), the ONE place Inter appears on this site; body stays
Instrument Sans. Favicons, the apple touch icon and `app/manifest.ts` icons
are the kit's `favicon/` files in `public/`. **The Open Graph image is now the
kit's `og-image-dark.png`**, not the three-words card: do not run `npm run og`
unless Kai wants the words card back. The old icon and the old card are in
`old-logos/` with rollback steps. The closing KELLERT wordmark
section was left in place as page art.

## Dot titles (added 2026-12-09)

Kai: every section title in the KELLERT dot style. `components/dot-title.tsx`
keeps the real heading in the document and lays the wordmark's own renderer
(`components/wordmark-canvas.tsx`, `title` prop) over it, sized by
`--dot-cap` and flush left; a pointer or finger scatters it like the
wordmark. The words are in `lib/titles.ts` (Products, The Library, Story) and
their letters are the block letters; see BLOCK LETTERS.

## The footer (rebuilt 2026-12-06)

Kai's call: the footer copies darce.app's layout. A black band on every page
(`.site-footer` in globals.css pins its own dark palette so the scroll fade
never reaches it; the mark is always the light file via `KlMark fixed="light"`),
with the KL mark and wordmark, the descriptor, the email beside Instagram and
Facebook icons, and the company line (© year, ABN, Sunshine Coast) on the left,
then Products (darce in lower case, Ekho), Company (Brand kit) and Legal columns, four like darce.app.
**Inverted to white on the black pages** (Kai, 2026-12-09): every page but
home, and home under reduced motion; black only under home's white tail. The
mark swaps between its light and dark files (`.foot-mark-*`). This replaces the old rules of no
social row and a mono identity line. The Record ledger rule above it is gone.

## The Brand kit page (added 2026-12-06)

`/brand` (Kai's call), laid out like darce.app's press page since 2026-12-06:
no visible heading since 2026-12-09 (Kai; the h1 is `sr-only`), the KL construction drawing across nearly the full width,
light on the page's black (no white panel), and the downloads straight under
it (the ZIP between two dimension rails, then Light, Dark and Grey mark SVGs),
then the colours. `components/logo-build.tsx` uses the official SVG's own
coordinates and follows Kai's Canva construction sheet (design DAHbjI-UZuo,
page 1: everything a multiple of the gap x). It plays once per page load when
in view (no Replay button, Kai's call), and pointing at a piece with a mouse
keeps that piece and its own measurements and fades the rest. CSS keyframes
in globals.css under THE BRAND KIT; reduced motion shows it finished. Since
2026-12-09 the mark builds the "Dominoes, top slides out" way Kai picked in the
KL logo build artifact: rigid moves only, clip paths hide each piece until it
leaves the shape it comes out of. Kai cut
the lockup, rules, spec cards and explanatory lines ("remove all that is not
necessary"). The ZIP at `public/brand/kellert-labs-brand-kit.zip` is built
from `../kl-brand-assets` (README, svg, png, icons, favicon, web); rebuild it
when the kit changes.

The top bar (2026-12-06, Kai): a thick, square-cornered rectangle, the KL
mark on the left and the wordmark on the right, no DARCE button. The footer
names the product "Darce" and its email link has no hover arrow.

**The bar's logo plays the logo build on the mark, on page arrival and on a
tap (2026-12-13, Kai: "same as Darce", then "also play on load").** The
Dominoes build from the Brand kit, once each time, about 1.6s; a tap's build
carries on across the trip home. The link is server-rendered with `data-play`
so a first load builds from first paint. The pieces are server-rendered in
`components/site-nav.tsx` (`.nav-build`), `components/logo-tap.tsx` only flips
`data-play` on the link, and the motion reuses the `lb-*` keyframes (globals.css,
THE BAR'S LOGO BUILD). No build under reduced motion.

**The bar is `position: sticky; top: 0` on a zero-height header, not `fixed`
(2026-12-11, Kai).** The fixed bar jumped and sat half off screen on Android
Chrome when the address bar showed and hid on a scroll back up. Sticky is laid
out in the document, so the address bar cannot move it; zero height keeps it
floating over the page where the fixed one sat. The header must stay a direct
child of `<body>` with no overflow or transform on body. No hide-on-scroll or
scroll-linked script on it, and nothing sized in `100vh` (use svh or dvh).

**The Library heading stands alone (2026-12-11 and 2026-12-13, Kai):** no
ledger rule, and no "13 books I recommend." line under it; "The Library" sits
flush left on the shell's edge.

## White pages (2026-12-13, Kai)

Every page but home and `/brand` is WHITE from the top: `/story` and all of
`/legal`. One rule in globals.css (WHITE PAGES) pins `--bg: 1` on any page
with no `.fade-track` and no `.brand-page`, so the nav, the KL mark and the dot
titles follow; `app/story/layout.tsx` and `app/legal/layout.tsx` set the
browser's theme colour to match. The footer on those pages is white too, not
the old #f5f5f5 grey. The white end of the palette is pure #ffffff everywhere,
home's white tail included. Home keeps its scroll from graphite to white and
its black footer; `/brand` keeps its black page and off-white footer
(`.brand-page` on its main is what exempts it, do not remove it). A new page
is white unless it opts out the same way.

## Plain home page, and glass panels (2026-12-14, Kai)

- **Home is PLAIN after the hero: no flock, no helix, no spiral, no glass
  tube** (2026-12-14, Kai: "Plain, no helix"). Behind Products, the Library
  and KELLERT is just the white page. The bookshelf runs full width.
- **Layering:** `.thread-zone` (everything after the three words,
  app/page.tsx) is z-index 1 with NO background: behind it is the hero's own
  white fill, then the white page.
- **Titles rest as their words.** They used to be shed by the helix (ARRIVAL
  in `wordmark-canvas.tsx`); with the helix gone, every dot title simply sits
  in place, and a pointer or finger still scatters it.
- **On a phone** the titles are the same block letters, smaller: nothing is
  coarsened any more (the old OR coarsening ran the I and B of LIBRARY
  together).
- **Rejected the same day, do not bring back:** a faint copy of the struck
  words left standing; the struck words' own cells left floating; a separate
  loose cloud above each title; a thread canvas only inside the zone.
- **Rejected 2026-12-14, do not bring back:** the flock of dots and its
  spinning double helix, and a WebGL glass tube in their place (Codrops
  "Reactive Depth" style). Kai saw both on preview and chose a plain page.
- **Glass panels** (`.glass-panel`, globals.css GLASS PANELS): the bar's clear
  glass, without lens or running light, on the legal info boxes and contents
  list, the Story rows, the Brand kit's mark downloads, and as a rim on the
  white pages' footer. The white pages stay FLAT white behind it, Kai's call:
  no gradient ground. Not on product tiles, the shelf or the book.

- Top bar on white (2026-12-14, Kai: "very slightly more visible on white"): on the white sections only the bar gets a 3.5% grey wash and a 7% inner hairline, scaled by --lg-light, so black sections are unchanged. No drop shadow still. Do not go heavier without his say.

## Nothing wider than the screen (2026-12-14, Kai)

On Kai's Android the page showed a white strip down the right and the top
bar would not stay at the top. Cause: the dot titles' canvases ran a padding
past the screen's right edge, so the page was wider than the phone and Chrome
zoomed out to fit, which also moves sticky and fixed boxes against what the
reader sees. The title canvas now stops at the screen edge, and
`.thread-zone` is `overflow-x: clip` (clip, not hidden: no scroll box, so
the sticky bar and vertical overhangs are untouched). Anything new must fit
the screen: check `scrollWidth === clientWidth` at 360px.

**KELLERT spans the phone** (same day, Kai): below 640px the wordmark breaks
out of the column and spans the screen less a slim edge, about 93% of it.

## Design system

Chalk on graphite, achromatic **except for one red strike** through MOTIVATION
and DISCIPLINE, which is the only colour on the site and carries the page's
argument; a second use of colour means the rule in `DESIGN.md`, Colour, needs
rewriting rather than stretching. Archivo expanded on the `wdth` axis. Type goes
through the `.type-*` classes in `globals.css`, never stacked utilities. Glass
is permitted on floating chrome only (the nav bar). **No ledger rule rows
anywhere (2026-12-13, Kai):** the label, hairline and fact row that opened
/story ("Story ... Sunshine Coast, Australia") and the legal pages ("Revised
...") is gone, along with `LedgerRule` and `.ledger-line`; headings stand
alone and the legal pages keep their "Last updated" line. Section spacing goes through `.section-step*`. **Anton never
appears on this site.** Full doctrine in `DESIGN.md`.

## Copy rules

- **No em dashes and no en dashes**, anywhere, including alt text, meta
  descriptions and OG strings. Commas, periods, or restructure.
- Voice: direct, dry, no fluff. Never "we": it is one person.

## Legal centre

Six documents under `/legal`, authored as data in their page files with
`lib/legal.ts` as the registry and `components/legal.tsx` as the renderer,
native to this site's achromatic system. They defer to darce.app for product
terms. `EFFECTIVE_DATE` in `lib/legal.ts` is hand-bumped when a document's
content changes. **They are unreviewed drafts and still describe a camera
demonstration the site no longer has**; that pass is owed. The old `/privacy`
URL 308-redirects to `/legal/privacy` in `next.config.ts`.

## Deploy: git push only

Deploy with `git push origin main`. Never run `vercel deploy` from this repo and
do not create a `.vercel/` link here (the exact inverse of `../../DARCE/web`).
Production must always equal `origin/main`.

## DNS (read before touching)

`kellertlabs.com` is registered at **Squarespace**, DNS is served by
`nsb1..nsb4.squarespacedns.com`, and **the zone is DNSSEC-signed**. **Never move
the nameservers to Vercel**: it does not support DNSSEC, and delegating without
first removing the DS record breaks validation of the whole zone, including MX,
which kills Google Workspace mail with a 24 hour recovery window. The site is
pointed at Vercel by the apex A record and the `www` CNAME only. MX, SPF, DMARC
and the `google-site-verification` TXT are never touched.
