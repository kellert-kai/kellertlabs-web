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


Achromatic. Tokens in `app/globals.css`: `--color-void` #08090a (page),
`--color-panel`, `--color-raised`, `--color-line` hairlines, and the chalk
scale `--color-chalk` #f2f4f5 (17.5:1 on void), `--color-chalk-2`, `--color-chalk-3`.
Never introduce a third colour, an accent, a gradient, a texture or a card.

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

The ledger rule (`LedgerRule` in `components/motion.tsx`) is the signature
move: two mono facts anchoring a hairline. Mono is reserved for things that are
true and countable.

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
thing that moves on it. The three words are dot-matrix cells on a canvas,
baked from the display face by `scripts/make-word-masks.mjs` into
`lib/words.ts` (canvas cannot render Archivo's width axis; `lib/wordmark.ts`
records the measurement). As the reader scrolls, MOTIVATION pixelates: its
cells scatter along a hashed direction and fade, and the red strike through it
scatters with them, because the strike is cells too. DISCIPLINE does the same.
OBSESSION then expands about the middle letter of the word, its middle S,
exponentially, until that stroke is wider than the screen and the screen is
chalk. The palette goes graphite to chalk underneath during the last stretch,
so the stage unpins onto a page the letter already painted, and the KELLERT
wordmark and the footer sit on white, the wordmark's cells drawn in the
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
typed. The anchor is the letter's DEEPEST INTERIOR POINT, found with a
distance transform, and the scale is solved so the solid ink around it reaches
the furthest corner of the viewport. Both of those are corrections: anchoring
on the longest ink run across the letter's middle row put it on the S's
diagonal, and magnifying a diagonal shows the staircase of its own edge, so
the end of the zoom was blocks rather than a letter; and solving against the
wider half of the width left the corners uncovered once the words were
centred. Measured, the screen is 99% solid at 0.73 and 100% at 0.75, which is
where the palette starts to turn. The h1 is real text under the canvas,
`fit-content` with auto margins so its box is the text's box and centred, and
the canvas lays its cells on that box: 42% of the measure from `lg`, 82%
below it (Kai's call, 2026-09-09). Hidden by visibility once the canvas has
painted. Under reduced
motion the track is one viewport, the words rest as cells, and the page
stays graphite.

**The pointer works through the zoom, because the zoom is a canvas transform
and the cursor has to be mapped back through it.** The letter grows by
`ctx.scale`, so the coordinates the simulation works in stop being the ones
the reader is pointing at, and the cursor was pushing whatever happened to sit
at that spot in untransformed space. That is why the effect appeared to die
partway in (Kai, 2026-09-10). The cursor is now mapped back through the
transform, and the radius and the force are divided by the same factor, so the
wake keeps one size ON SCREEN while the letter grows underneath it. The rest
thresholds are measured in screen pixels for the same reason, or the loop would
sleep on a motion the zoom is magnifying into view.

What replaces the old fade is a taper on **how many cells are left in the
wake**, which is the thing that actually decides whether there is anything to
stir. Measured at 1440: the zoom runs to 162.8x, taking a cell from 2.5px on
screen to 407px. Full strength while two or more cells fit the wake's radius,
nothing left by half a cell, which lands the end at about 85% of the zoom
rather than a third of the way in. Past that the cursor would be sliding one
enormous block, which is the glitch, not the effect.

**The pointer pushes a cell from where it IS, not from where it started.**
That reads as pedantry and is not: the scroll throws a cell up to forty cells
from its home, and the first version measured the pointer's distance against
the home, so running a cursor through the drifting cloud did nothing while the
empty space the words came from stirred cells a hundred pixels away. Kai
caught it on 2026-09-10. The throw is now part of the distance, one number
(`scatter`) is written onto the cells and read by both the paint and the
pointer so the two cannot disagree, and the push radius widens with the
scatter, because loose cells should take a wider wake than a settled word.
Verified with the cursor parked 120 CSS px above the nearest cell's home,
beyond the 108 px radius, where the old rule could move nothing: about 3,600
pixels changed, essentially the whole local population of the cloud.

A parked cursor is not idle motion. The cells settle against a force that is
not moving, and the loop then stops: measured 2026-09-09 on the production
build, the frame rate falls to zero about three and a half seconds after the
pointer stops, and stays there. That settle is longer than it looks, so a
sleep test with a four second window will read as a loop that never stops.

**The letters, and why a word is not one bitmap.** Every word is assembled
from shared per letter bitmaps at whole cell offsets, both at bake time and
again in the renderer when the grid coarsens for a narrow screen. That is the
answer to a real defect Kai photographed on 2026-09-09: the two S's of
OBSESSION were visibly different shapes, and stems that should have been a
straight run of cells carried a one cell jog. The cause was thresholding each
WORD on one grid anchored at the word's left edge, so a letter was quantised
against wherever the shaper happened to put it. Three things fix it and all
three are load bearing.

- **Columns are counted from each letter's own ink edge, rows from a datum
  shared by every letter.** The first makes a letter reproducible, the second
  keeps the flat topped letters on one cap line.
- **Letter positions round to whole cells.** It costs at most half a cell of
  tracking, a fraction of a pixel on screen, and it is what lets the renderer
  coarsen a letter rather than a word.
- **The resting picture is snapped to whole device pixels.** A dot is a few
  pixels square; drawn at a fractional offset it is antialiased into a soft
  blob, and no two letters were softened alike. The words are composed by
  blitting one crisp sprite per letter, so a repeated letter is identical down
  to the pixel and not merely down to the cell.
- **The CELL is a whole number of device pixels, and the master grid is
  resampled at a fractional step to suit it.** This is the reverse of the
  obvious order and it is the fix for a moire Kai photographed on 2026-09-10.
  Deriving the cell from the box gives a pitch like 5.09 device pixels, and
  rounding each dot onto that pitch drops a pixel every eleventh column:
  measured at 1440, the gaps ran 1,1,1,1,1,2,1,1,1,1,1,1 in BOTH directions,
  and a seam every eleven dots reads as a plaid laid over the type. Fixing the
  cell at `ceil(MIN_CELL * dpr)` device pixels makes every dot and every gap
  identical, and costs at most one cell of word width against the h1 box.
  Measured after: 201 dots of 4 pixels and 200 gaps of 1, with no other value
  in either axis.
- **A cell in MOTION is snapped too, not just a resting one.** The two paths
  have to agree: a resting word is blitted from its sprite, but the moment the
  pointer displaces a cell the renderer draws it cell by cell, and drawing at a
  fractional offset antialiases the dot across the pixels it straddles, which
  spreads its ink and dims it. Cells the cursor had touched went visibly grey
  beside their untouched neighbours, and it read as the dots changing colour
  under the pointer (Kai, 2026-09-10). Motion quantised to a device pixel is
  invisible at this size. Measured after: the whole canvas carries exactly two
  shades, chalk and strike red, both at full alpha, at rest and under a cursor
  alike.
- **`dpr` is clamped at 3, not 2.** A 2x screen at 110% browser zoom reports
  2.2, and drawing at 2 hands the browser a canvas to rescale, which undoes
  every snapped edge above.

Verified from the rendered pixels rather than from the code: at 1440 every
repeated letter across the three words is pixel identical to its twin, 0 of
3185 differing for the O's of MOTIVATION, 0 of 1176 for the I's of DISCIPLINE,
0 of 3575 and 0 of 6050 for the O's and S's of OBSESSION. The bake also runs
at 900px rather than 480, which puts about 53 pixels in a cell instead of 15,
and that is most of why the strokes come out straight: the threshold is an
area measurement and its precision is the number of samples.

The red strike is cells on the same grid as the letters it crosses, not a
rectangle over them. It pixelates with the word on the scroll and it is pushed
aside by the pointer, which is what makes it belong to the drawing rather than
sit on top of it. Kai's call, 2026-09-09.

The colour change works by remapping the colour tokens themselves on `html`,
outside every `@layer`, so the nav and the footer follow without knowing.

Lenis smooth scroll. Reveals are CSS transitions gated on an
IntersectionObserver in `components/motion.tsx`, with a `<noscript>` block in
the layout forcing the settled state. Motion is caused, never ambient: nothing
loops beside text being read. Reduced motion: Lenis is never constructed and
reveals render final state.

## Banned

Custom cursors, preloaders, a "scroll to explore" chevron, marquees, parallax
on text, autoplaying audio, hover effects that trigger layout, scroll-jacking,
stock photography, and any decorative element that animates while the reader
is reading.
