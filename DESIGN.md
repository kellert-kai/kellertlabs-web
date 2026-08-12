# DESIGN.md — Kellert Labs

The visual system. Product truth lives in PRODUCT.md; agent operating rules live
in CLAUDE.md. Tokens are implemented in `app/globals.css`'s `@theme` block,
which is the machine-readable source of truth for every value below.

## The idea, in one line

**Chalk on graphite. Colour is reserved for evidence.**

## The governing rule

The site states four research positions, three of which have nothing built.
Those are **claims, and claims are colourless.** The only two coloured objects
on the entire site are the two pieces of real evidence:

1. **The DARCE specimen plate** — something shipped. Quoted product colour.
2. **The live mirrored figure and its telemetry** — something happening on your
   body, right now. `--color-live`, and only while the camera is running.

Everything else is chalk on graphite. This is what makes the achromatic
direction an argument rather than a mood: the palette enforces the honesty
framing. When the camera turns on, the site gains colour because the visitor has
just become the evidence.

## Separation from DARCE

The studio must not look like its product. The separation is systematic across
the whole system, not one swapped hex:

| | Kellert Labs | DARCE |
|---|---|---|
| Neutrals | cold, OKLCH hue ~248 | warm bone, hue ~87 |
| Display face | Archivo, **expanded** (wdth 108-118) | Anton, **ultra-condensed** |
| Canonical mode | dark, pinned, no toggle | light |
| Accent | none | one red `#C5302A` |
| Signature move | the ledger rule | mono uppercase eyebrow |

DARCE's brand guide states the studio is "surfaced only where it adds
credibility" and bans glass on web. The studio inherits that ban.

## Colour

Full token set in `app/globals.css`.

Against `--color-void`: chalk 17.5:1 (AAA), chalk-2 8.8:1 (AAA), chalk-3 5.0:1
(AA at all sizes), live 12.7:1 (AAA).

Against `--color-specimen-bone`, which is the only light surface on the site and
therefore the easiest one to get wrong: every label on the plate is an ink
`color-mix`, and the mixes are 74% and above. Measured in the browser: 9.3:1 to
13.2:1. Earlier values of 50% and 55% measured under 4.0:1 and failed the floor
for small text. Any new text on the plate must be measured, not eyeballed:
ink at 55% looks perfectly readable on a large screen and is not.

**Never introduce** a third colour, an accent, a status green, a warning amber,
a gradient as decoration, glass, backdrop-blur, a shadow, a texture, or a card.
Status is communicated achromatically, by value and weight rather than hue: the
MMA row's `SHIPPING` is chalk at 600, the three `OPEN` rows are chalk-3 at 500.

That signal depends on a cascade detail worth stating once. The `.type-*`
classes live in **`@layer components`**, and must stay there. Unlayered CSS
outranks every layer regardless of specificity, so while these rules sat
unlayered they silently beat every Tailwind utility applied alongside them:
`type-ledger text-chalk` rendered chalk-3, which erased this status signal
entirely, greyed the nav wordmark, and killed the hover state on all three
footer links. Nothing errored.

The specimen tokens (`--color-specimen-*`) may appear **only** inside
`components/specimen-plate.tsx`. On that plate the colour is quoted but the
typography is not: Anton never appears on this site, and neither does torn
paper, grain, or `.paper-card`. Kellert Labs' own Archivo and Instrument Sans on
DARCE's bone reads instantly as "the studio describing the product", which turns
the constraint into the design idea.

## Type

Archivo (display, expanded) / Instrument Sans (body) / IBM Plex Mono (data).

**Always use the `.type-*` classes, never stacked utilities.** Archivo's
expanded width is the entire basis of the separation from Anton, and
`font-variation-settings` cannot be expressed as a Tailwind theme token.
Declaring `axes: ["wdth"]` in next/font only makes the axis *available*; it does
not set it. Left to utilities the display type silently renders at wdth 100 /
wght 400 and the art direction quietly does not happen. This already occurred
once during the build.

Display line breaks are **authored**, never automatic, so `.type-display-1` and
`.type-display-2` set `text-wrap: nowrap` at every width. There is no release
breakpoint: instead the sizes are solved so the longest line always fits.

The binding constraint is the longest **line**, not the longest word. Measured
in the real faces: `performance` 9.16em, `goes unrecorded.` 11.81em. Both ends
of each clamp are bounded by it, including the cap, because the shell stops
growing at 1512px while the padding keeps growing to 88px, so available width
*decreases* on very wide screens. display-2 additionally needs a breakpoint-aware
size, because it moves from full-bleed to 7 of 12 columns at `lg`, where the
available width steps down.

`.type-display-3` carries the register's questions, which are sentences. It
wraps and balances, and must never inherit that nowrap.

### The signature move: the ledger rule

Every section opens with one full-bleed hairline carrying two facts, the rule
broken around them:

```
01 ─────────────────────────────────────────────  THE MISSION
```

Then the display headline, flush left. Nothing else. It replaces decoration with
an index and makes the page scan like a lab logbook. The mono eyebrow is banned.

## Layout

12 columns, gutter 24px / 32px at ≥1024. Container `max-width: 1512px`, padding
`clamp(20px, 4.5vw, 88px)`. Breakpoints 480 / 768 / 1024 / 1280 / 1600. Spacing
scale 4 8 12 16 24 32 48 64 96 128 176 240, nothing off-ramp. Section rhythm
`clamp(112px, 16vh, 224px)`. Hero is `100svh`, not `vh`, so mobile browser
chrome never clips the figure. Body copy never exceeds 68 characters.

**Sections are separated by the ledger rule and space. That is the entire
mechanism.** No cards, no boxes, no background changes, no dividers. The single
exception on the whole site is the specimen plate, and it is an exception
precisely so that it lands.

Corner radius is 0 everywhere except the two interactive controls, which get 2px.

## The figure

The protagonist. Canvas 2D, 33-landmark BlazePose vocabulary shared by the
autonomous and live modes so the handoff is a blend rather than a swap.

Treatment: two-pass mass and line (a filled torso quad plus faint limb strokes
under crisp 2.4px bones), z-depth mapped to stroke width and alpha, bone alpha
gated on landmark visibility, a short gradient-faded ground line with a soft
contact ellipse, and velocity-driven glow on at most six joints.

Twelve major joints when idle; all 33 only in live mode. Every landmark drawn as
a dot is the visual signature of an unedited MediaPipe sample and buries the
line work. **Resist the rainbow skeleton.**

The figure overlaps the headline rather than sitting beside it. Boxing them into
separate columns shrinks both and makes the page look templated.

## Motion

Tokens `--dur-1` through `--dur-6` and three eases in `globals.css`.

Entrance grammar, once per section: rule draws (scaleX from left) → headline
masks up via clip-path, **per line, never per letter** → lede and body rise 16px.

**No animation library.** framer-motion was here and was removed after
measurement: LazyMotion with domAnimation still shipped the layout `projection`
engine this page never uses, taking the bundle 22KB over budget for four effects
that are CSS transitions. `components/motion.tsx` is now an IntersectionObserver
flipping one `data-inview` attribute, with the animation expressed as CSS in
`globals.css`. That is also the better engineering: CSS transitions run on the
compositor, while a JS animation library runs on the same main thread as wasm
pose inference.

The observer uses an effectively unbounded top `rootMargin`. An element that
skips the viewport between two rendered frames, on an anchor jump or a restored
scroll position, is never observed as intersecting, so its callback never fires
and its content stays at opacity 0 permanently. Extending the root upward makes
"already scrolled past" an intersecting state. A `<noscript>` block in the root
layout forces the settled state, so the page is never blank without JavaScript.

**Motion is caused, never ambient.** Every moving element on the page is
caused by the reader: scroll position, hover, press, or the camera. Nothing
loops beside text that is merely being read. Every section demonstrates its
own claim with the same body, the chalk figure: that is what the vignette
system is for, one figure moved only by the reader's own scroll, hover,
press or toggle, section after section. The camera remains the only source
of `--color-live`.

**Amended 2026-08-11,** replacing the earlier "exactly three moving things"
budget. That budget conflated quantity with discipline: it counted moving
elements instead of asking what caused them to move. The real rule was
always about ambient decoration, not a headcount, and a reader-caused
demonstration instrument does not become wallpaper by existing in a sixth
section instead of a third.

### The scroll changes character as the reader descends

Added 2026-08-11. The page is a journey, not a stack: vertical hero, Mission
scrubbed by scroll, the register **pinned and travelling horizontally**,
Vision's pin, the plate arriving under a lens, About motionless. Three rules
hold it together.

**Panels dwell, they do not drift.** The horizontal chapter holds each panel
still for the first and last 35% of its transition and moves through the
middle 30% on a smoothstep, so about three quarters of the chapter is a fully
seated, fully readable panel. Mapping travel linearly to scroll is the obvious
thing and it is wrong for text: a headline with its left third sheared off
reads as broken, not as moving. The progress fill stays linear while the seat
eases, deliberately, because a fill that froze through every dwell would be
telling the reader that a third of their scrolling did nothing.

**A format change must not cost an argument.** The four register rows are
identical so the three OPEN lines and the one SHIPPING line are directly
comparable, and horizontal travel destroys that by never showing two rows at
once. The rail index therefore prints each line's status for the whole
chapter. If a future format takes a comparison away, it owes the reader a
replacement rather than a shrug.

**A fixed overlay exists only while it is being caused.** The traveling
figure crosses every piece of content eventually, because no corner of a
scrolling page is permanently empty; it printed its step count straight
through a section's ledger fact. Moving the box is not a fix. It walks while
the reader scrolls and withdraws about a second after they stop, which is
when they start reading. Anything else fixed to the viewport owes the same.

There are now **two pins**, the register rail and Vision. Both are strict
enhancements: below `lg`, under reduced motion, without JavaScript, or when a
measured fit guard says the tallest panel will not fit its viewport, each one
renders as the ordinary vertical stack. The rail refuses at 1024x700 by about
15px rather than clipping. A pin that cannot fall back is not a pin, it is a
trap.

### Reduced motion

Lenis is never constructed. Reveals render final state. The hero figure freezes
to one composed held pose, not to a blank canvas and not to a spinner: a frozen
figure is a diagram, an empty canvas is a bug. Both pins are **removed
entirely**, not slowed: Vision renders as four stacked static frames and the
register returns to its vertical stack. A pinned scroll sequence with no
unpinned fallback is an accessibility failure, not a preference. Every section
vignette renders its server-drawn SVG twin, captioned with a value that is true
of the pose being shown, and the traveling figure and the click marks do not
exist at all; their chunk is never fetched. The camera button stays **enabled**,
because mirroring your own body is self-initiated motion, not the unrequested
motion the preference targets.

The renderer listens to `matchMedia` itself rather than reading a React hook,
because it lives outside React and the OS setting must take effect live.

## Banned

Custom cursors, page-load preloaders with percentage counters, a bouncing
"scroll to explore" chevron, marquees, parallax on text, autoplaying audio,
hover effects that trigger layout, scroll-jacking (Lenis smoothing is fine,
wheel hijacking is not), stock fitness photography, gym b-roll, anatomical
render cliches, glowing brains, particle-mesh faces, and any decorative element
that animates while the reader is reading.

The only human imagery on the site is the figure and one duotone portrait.
