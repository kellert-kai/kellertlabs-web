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

Full token set in `app/globals.css`. Contrast measured against `--color-void`:
chalk 17.5:1 (AAA), chalk-2 8.8:1 (AAA), chalk-3 5.0:1 (AA at all sizes),
live 12.7:1 (AAA).

**Never introduce** a third colour, an accent, a status green, a warning amber,
a gradient as decoration, glass, backdrop-blur, a shadow, a texture, or a card.
Status is communicated by type weight, not hue: the MMA row's `SHIPPING` is
chalk at full weight and the three `OPEN` rows are chalk-3.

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

Display line breaks are **authored**, never automatic. `.type-display-*` sets
`text-wrap: nowrap`, released only below 27rem.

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

Entrance grammar, once per section, `viewport={{ once: true, margin: "-12% 0px" }}`:
rule draws (scaleX from left) → mono facts fade → headline masks up via
clip-path, **per line, never per letter** → lede and body rise 16px.

**Interactivity budget: exactly three moving things.** The hero, the Engineering
telemetry, and the Vision pin. Six still sections make three moving ones feel
expensive; invert the ratio and every one becomes wallpaper.

### Reduced motion

Lenis is never constructed. Reveals render final state. The hero figure freezes
to one composed held pose, not to a blank canvas and not to a spinner: a frozen
figure is a diagram, an empty canvas is a bug. The Vision pin is **removed
entirely**, not slowed, and renders as four stacked static frames; a pinned
scroll sequence with no unpinned fallback is an accessibility failure, not a
preference. The camera button stays **enabled**, because mirroring your own body
is self-initiated motion, not the unrequested motion the preference targets.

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
