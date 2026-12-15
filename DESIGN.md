# DESIGN.md — Kellert Labs

Rewritten 2026-09-09, when the site became one page of three words. The
long-form doctrine this replaced (the figure, the register rail, the plates,
the statue, the wordmark, the motion budget) is preserved in the archive
beside the repo, `../backups/web-before-three-words-2026-09-09-1846.tgz`.

## The idea, in one line

Chalk on graphite. Three words in expanded type, and nothing to distract from
them.

## Colour

**Achromatic, with exactly one exception, added 2026-09-09 at Kai's call.**
MOTIVATION and DISCIPLINE are struck through in red and OBSESSION is not, and
that mark is the page's whole argument. It is the only colour on the site.

The rule this replaces was a flat ban with a different exception: colour was
reserved for evidence, and the one coloured object was the live camera figure,
which left with the pose engine. So rather than pretend the ban still holds,
the rule is now: **colour appears once, and only to carry meaning that the
type cannot.** A second use means this rule needs rewriting again rather than
stretching. `#e8342a` on `--color-void` measures 4.5:1, comfortably past the
3:1 a non-text graphic needs, and it never meets the white page because both
struck words are gone long before the palette turns.

**Rewritten 2026-09-19, again at Kai's call: the Library's books are in their
real colour.** The site's OWN colour is still one red strike; the covers,
their spines and boards, and the cream paper of an opened book are the
colours of real objects being shown, not the site's palette, the way a
photograph of a book would be. That is the whole exception. A coloured
button, heading, rule or accent is still banned, and if the site ever spends
colour on its own chrome again, this section needs rewriting, not stretching.

**Rewritten 2026-12-09, at Kai's call: the Products tiles are in each
product's own brand colours** (DARCE #B91F00 and cream #F3EFE6; Ekho #0E0F0C,
cream #F4EEDC, sage #7FC29B, green #1F4D38) with real snapshots of each
product. Like the books, these are the products' colours, not the site's.
The tiles are also the one place cards, rounded corners and gradients are
allowed, because each tile is the product's own surface. The site's chrome
stays achromatic.


Achromatic. Tokens in `app/globals.css`: `--color-void` #08090a (page),
`--color-panel`, `--color-raised`, `--color-line` hairlines, and the chalk
scale `--color-chalk` #f2f4f5 (17.5:1 on void), `--color-chalk-2`, `--color-chalk-3`.
Never introduce a third colour, an accent, a gradient, a texture or a card.

One recorded exception (Kai, 2026-12-14): the shape field wallpaper behind the home page (components/shape-field.tsx), a faint tight grid of the KL mark's own shapes in the page's ink, turning a quarter on each new section. It is the only texture; add no other.

## Type

Archivo, with the expanded `wdth` axis as the basis of the separation from
DARCE's condensed Anton, which never appears here. Every size is a `.type-*`
class in `globals.css` with its `font-variation-settings` bundled in, never
stacked utilities.

`.type-display-1` and `.type-display-2` are `nowrap` and their line breaks are
authored, so the longest LINE must fit at every viewport. The clamps were
solved against a binding line of 8.46em (display-1) and 11.81em (display-2).
"Motivation" measures 7.18em, "Discipline" 6.42, "Obsession" 6.89, so the
three words sit under the clamp with slack. Measure before changing a word: a
hidden span in the class at `font-size:100px` after `document.fonts.ready`,
width / 100.

Glass is no longer the bar's alone: since 2026-12-13 (Kai) boxed content may
use `.glass-panel` (globals.css, GLASS PANELS); see CLAUDE.md for where.

The ledger rule (a label, a hairline and a fact in one row above a heading) was
removed site-wide on 2026-12-13 (Kai), with its `LedgerRule` component and
`.ledger-line` CSS; do not bring it back. The `.type-ledger` mono type remains.
Mono is reserved for things that are true and countable.

## Layout

One page: the h1 fills the first viewport, then the footer. `SHELL` in
`lib/site.ts` is the 1512px measure with its responsive gutter, shared by the
page, the legal centre and the footer. Section spacing goes through
`.section-step`, `.section-step-approach` and `.section-step-rest`.

## Chrome

The nav is a floating glass capsule (`components/site-nav.tsx`): the name, and
the DARCE button, which opens darce.app in a new tab, in the slot where
darce.app puts its CTA. Glass and shadow are permitted on floating chrome only,
achromatic, one blur value, with the 10% white hairline, never on body content.

**One exception, added 2026-09-20 at Kai's call: the opened Library book carries
shadow**, because it is a depicted object rather than a piece of this site. A
real book under a lamp has a gutter that darkens into the fold, paper set down
inside boards that stand over it, and a grain, and the open book was reading
flat without them. So it gets a bowed gutter gradient at each page's fold,
inner shadow at the
paper's edges, a lit board edge in the book's own `--spine`, and a faint noise
tile, all achromatic and all on the drawing of the book. This does not reopen
shadow anywhere else: a shadow, a glow or a raised card on the site's OWN
chrome or body content is still banned, and the shelf, the words, the rules and
the footer stay flat. Anything that wants shadow and is not a depicted object
needs this section rewritten, not stretched.

The footer (`components/site-chrome.tsx`) is a colophon: the mark and the
three words as a sentence on the left, then Studio (darce.app, Instagram and
Facebook, which replaced Email on 2026-09-11) and Documents (printed from
`LEGAL_DOCS`, so it cannot drift), then a mono identity line under a hairline.
The social accounts are plain text links in that column, from `SOCIAL` in
`lib/site.ts`, never a row of icons, and there is no back to top and no form.
Every Studio link leaves the site, so all three open a new tab (Kai,
2026-09-11) and tell a screen reader so; the Documents stay in the same tab. The DARCE button in the bar follows the same rule.
They carry `noopener` but not `noreferrer`, so darce.app still sees where a
visit came from.

**Footer links carry a hover chevron**, placed as in the Youi footer Kai
supplied and drawn to the thick, round-capped chevron he sent after it
(2026-09-10). At rest the column is flush left; on hover the label slides right
by 1.15em and the chevron fades in where it was, in full chalk, which on the
white footer is black. It points RIGHT, at the link, although the reference was
drawn pointing down: beside a link a down chevron reads as a dropdown. It is an
SVG mask on an empty box rather than a glyph, because a glyph is only as heavy
as its font drew it, and the empty box leaves a screen reader nothing to
announce. It moves only transform and opacity, and the link's own box never
changes size, so the hover triggers no layout: measured, the box and the
document width are identical before and after. The hover half is gated on
`(hover: hover)` so a tap cannot leave one stuck on a phone, and keyboard focus
shows the same state. Under reduced motion it appears without sliding, and
because that page stays graphite the chevron is chalk on dark there.

## Motion

**The scroll, added 2026-09-09.** The page's one animation, and the one
thing that moves on it. The three words are pieces of the KL mark on a canvas,
set in the hand built block letters of `lib/block-font.ts` (see BLOCK LETTERS
below; canvas cannot render Archivo's width axis, so they were never canvas
text). As the reader scrolls, MOTIVATION comes apart: every piece leaves on
its own, with its own hashed direction, distance, spin and moment, and fades,
and the red strike through it leaves the same way, because the strike is
pieces too. DISCIPLINE does the same. OBSESSION then expands about one square
in the middle stroke of its middle S, exponentially, until that one square is
larger than the screen and the screen is chalk. The palette goes graphite to
chalk underneath during the last stretch,
so the stage unpins onto a page the letter already painted, and the KELLERT
wordmark and the footer sit on white, the wordmark's pieces drawn in the
current chalk, which by then is near-black.

It is a pure function of scroll position. `components/scroll-fade.tsx`
writes one number, `--p`, onto `<html>` and dispatches it as an event;
`components/words-canvas.tsx` paints from it, once per change, and holds no
frame while idle. The ranges live once, in `lib/timeline.ts`: hold to 0.05,
MOTIVATION 0.05 to 0.26, DISCIPLINE 0.24 to 0.45, the zoom 0.47 to 0.75, the
palette 0.75 to 0.90, on a 360svh track. Both the track and the ranges were
cut on 2026-09-09 at Kai's call, so read them from the file rather than from
any number quoted elsewhere. The zoom anchor and the
scale that consumes the screen are derived at layout, never
typed. The anchor is the CENTRE OF ONE SQUARE, the middle module of the
middle stroke of the middle S, and the scale is solved so that one square
reaches the furthest edge of the screen each way, with a 4% margin. Until
2026-12-15 it was the letter's deepest interior point and the pieces were
swapped for solid ink on the way in; see BLOCK LETTERS. The h1 is real text under the canvas,
`fit-content` with auto margins so its box is the text's box and centred, and
the canvas lays its cells on that box: 42% of the measure from `lg`, 88%
below it (Kai's call, 2026-09-09). Hidden by visibility once the canvas has
painted. Under reduced
motion the track is one viewport, the words rest as pieces, and the page
stays graphite.

**The pointer works through the zoom, because the zoom is a scale about the
anchor and the cursor has to be mapped back through it.** The letter grows,
so the coordinates the simulation works in stop being the ones
the reader is pointing at, and the cursor was pushing whatever happened to sit
at that spot in untransformed space. That is why the effect appeared to die
partway in (Kai, 2026-09-10). The cursor is now mapped back through the
transform, and the radius and the force are divided by the same factor, so the
wake keeps one size ON SCREEN while the letter grows underneath it. The rest
thresholds are measured in screen pixels for the same reason, or the loop would
sleep on a motion the zoom is magnifying into view.

**The push fades out early in the zoom.** A piece pushed a few pixels at rest
is magnified with everything else, into blocks sticking out of the S: Kai saw
that as a glitch on 2026-09-19. One number, `calm(s)` in `words-canvas.tsx`,
eases from 0 at 1x to 1 at `CALM_AT` (3x), and the push and every pushed
offset fade by it, so displaced pieces ease home as the reader scrolls, even
with the loop asleep. It moves pieces and nothing else. Until 2026-12-15 the
same number also filled the gaps between cells with ink as it rose; that is
gone, see BLOCK LETTERS.

**The pointer pushes a piece from where it IS, not from where it started.**
That reads as pedantry and is not: the scroll throws a piece well clear
of its home, and the first version measured the pointer's distance against
the home, so running a cursor through the drifting cloud did nothing while the
empty space the words came from stirred pieces a hundred pixels away. Kai
caught it on 2026-09-10. The throw is now part of the distance, one number
(`scatter`) is written onto the pieces and read by both the paint and the
pointer so the two cannot disagree, and the push radius widens with the
scatter, because loose pieces should take a wider wake than a settled word.
Verified on 2026-09-10, on the cells of the day, with the cursor parked
beyond the radius of the nearest cell's home, where the old rule could move
nothing.

A parked cursor is not idle motion. The pieces settle against a force that is
not moving, and the loop then stops: measured 2026-09-09 on the production
build, the frame rate falls to zero about three and a half seconds after the
pointer stops, and stays there. That settle is longer than it looks, so a
sleep test with a four second window will read as a loop that never stops.

**BLOCK LETTERS (2026-12-15, Kai: "fix all these letters, how they're changing
shape ... make all the letters symmetrical ... Perfectly built. And make sure
all the small shapes discard on their own").** Every word a canvas draws, the
three opening words, the section titles and KELLERT, is set in one hand built
alphabet, `lib/block-font.ts`, and drawn from the KL mark's pieces in
`lib/logo-shapes.ts`. It replaced the display face baked to bitmasks
(`lib/words.ts`, the masks in `lib/titles.ts` and `lib/wordmark.ts`, and
`scripts/make-word-masks.mjs`, all removed) and the run time coarsening of
those masks to about six rows of cells, with a hash choosing the piece in each
cell. Three things were wrong with that and each has one answer.

- **The letters were lopsided and noisy. Now a letter is drawn once, by hand,
  on a module grid.** 5 modules of cap height for every letter, every stroke
  one module, one module between letters; most letters 5 wide, E and L 4, I 1,
  M and N 6. A module is the mark's square or one of its four right triangles,
  written in the source as one character each so the letter can be read there.
  A triangle alone chamfers the corner of a round letter; two side by side are
  one module of a 45 degree stroke. Nothing is sampled, thresholded or picked
  by a hash, so a letter is the same pieces at every size and every instance
  is identical. **Symmetry is exact, module for module, triangles mirrored:**
  A H I M O T U V Y left to right, B C D E H I K O top to bottom, S and N on a
  half turn. Do not add a letter or edit one without checking it against
  those lists.
- **The zoom changed the word's shape. Now there is one way to draw a word.**
  The zoom used to cross fade from pieces to solid rectangles so the gaps had
  closed before they filled the screen, and Kai saw the letters turn into
  chunky blocks partway in. The zoom now traces the same pieces by the same
  function as the resting word, larger, at every scale, and ends on white
  because the anchor's own square has grown past every edge of the screen. No
  solid pass, no second grid, no swap. Do not bring any of them back.
- **Pieces left in clumps. Now every piece leaves on its own.** Each has its
  own hashed direction, distance, spin and delay (the first half of a word's
  scatter range is pieces setting off one after another, the second half is
  one piece's flight), and each piece in flight is filled on its own at its
  own opacity. Nothing is drawn per letter or per row while a word comes
  apart.

The rules that were already there still hold. **The module is a whole number
of device pixels**, the largest that fits the widest word in its box, and
every origin is snapped to a device pixel, so every piece and every gap is
the same piece and the same gap (the moire Kai photographed on 2026-09-10 came
from a fractional pitch). At 360px wide the opening words' module is 5 CSS px.
**A resting word is one blit of a picture drawn by the same function, on the
same origins, as the moving one**, so nothing changes shade or position when a
pointer first touches it. **`dpr` is clamped at 3, not 2**: a 2x screen at 110%
browser zoom reports 2.2, and drawing at 2 hands the browser a canvas to
rescale. Pointer and throw distances are a base in pixels plus a share of the
module, not a count of modules, because a module runs from 5px in the opening
words on a phone to about 34px in KELLERT on a desktop.

The red strike is the mark's bar, one length per module, on the same grid as
the letters it crosses, not a rectangle over them. It comes apart with the
word on the scroll and it is pushed aside by the pointer, which is what makes
it belong to the drawing rather than sit on top of it. Kai's call, 2026-09-09.

The colour change works by remapping the colour tokens themselves on `html`,
outside every `@layer`, so the nav and the footer follow without knowing.

Lenis smooth scroll. Reveals are CSS transitions gated on an
IntersectionObserver in `components/motion.tsx`, with a `<noscript>` block in
the layout forcing the settled state. Motion is caused, never ambient: nothing
loops beside text being read. (The Library's books turned slowly on their own
for part of 2026-09-19; that loop is gone.) One 2026-09-19 exception to
"only transform and opacity move": on the Library shelf a book's slot WIDENS
as it turns to show its cover, so its neighbours slide aside the way books do
on a real shelf. One flex item at a time, never on scroll; anything else that
animates layout still needs this rule rewritten first. Reduced motion: Lenis
is never constructed and reveals render final state.

**The Library's motion, 2026-09-19.** One exception to "never ambient", made
at Kai's request: when the shelf is wider than the screen (a phone), it
drifts left and right on its own at 18px/s (`components/shelf-drift.tsx`),
so a reader sees there is more of it. It pauses under a mouse resting on it,
for 4 s after any touch, wheel, key or focus, while a book is open, off
screen and in a hidden tab, and never runs under reduced motion. A shelf
that fits the screen never moves. Everything else on the shelf is caused:

- **Tilt.** The book under a mouse tilts toward the pointer, up to 25deg,
  eased flat on leave. Mouse only; nothing runs with no book hovered.
- **Flight.** A click flies the book out of its exact spot on the shelf to
  the middle of the screen (a FLIP, 550ms), and on close flies it back and
  lands it in the same spot (`components/book-flight.tsx`). The page stays
  locked until it lands.
- **The flick.** As the book opens, its pages flick over, as many as its
  page count suggests (8 to 24), drawn as gradients, never text. Both pages
  of text come clear together, and only once the last flicked page has
  finished fading off the left one: a frame with one page readable and the
  other still covered is the one thing the reveal must never show.
- **The wheel.** Over an open book a wheel scrolls the page it is over, and
  when that page is already at that end it scrolls the other page of the same
  book (`components/open-book-scroll.tsx`). That is not scroll-jacking: the
  page behind is locked while a book is open, so the wheel has nowhere else
  to go.

Reduced motion: no drift, no tilt, no flight.

## Banned

Custom cursors, preloaders, a "scroll to explore" chevron, marquees (the
narrow Library shelf's slow drift is a recorded exception; see Motion), parallax
on text, autoplaying audio, hover effects that trigger layout (one recorded
exception, the Library shelf; see Motion), scroll-jacking,
stock photography, and any decorative element that animates while the reader
is reading.
