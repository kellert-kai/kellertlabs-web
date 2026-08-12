import { Arrival } from "@/components/vignettes/arrival-mount";
import { PRODUCT } from "@/lib/site";

/**
 * The DARCE specimen plate.
 *
 * The lightest object on an entirely dark site, and one of exactly two places
 * colour appears. It is framed as a specimen rather than a section: a sample of
 * the product, mounted, with the studio describing it from outside.
 *
 * The critical constraint is that the COLOUR is quoted and the TYPOGRAPHY is
 * not. DARCE's bone, ink and red are borrowed exactly. Anton, the torn paper,
 * the grain and the .paper-card treatment are not, and never appear here. The
 * plate is set in Kellert Labs' own Archivo and Instrument Sans, which reads
 * immediately as the studio talking about the product rather than the product
 * talking about itself, and is what DARCE's own brand guide asks for when it
 * says the studio is surfaced only where it adds credibility.
 *
 * It is the page's primary outbound link; the footer repeats the same
 * destination in its record line.
 *
 * ARRIVAL. The four `var(--plate-*, x)` below are the whole of this plate's
 * scroll-linked entrance, and every one of them declares its RESTING value as
 * the fallback. Nothing sets those properties unless the lazy driver in
 * components/vignettes/arrival.tsx is mounted and running, which means the
 * finished plate is what a visitor gets with JavaScript off, under
 * prefers-reduced-motion, and in the moments before the chunk lands. The driver
 * can only take the finished state away and give it back. Written the other way
 * round, from `opacity: 0` in this file, every one of those three readers would
 * be left with a permanently half-arrived plate.
 *
 * The former `<Reveal>` wrapper is gone rather than kept alongside: a 16px rise
 * plus a fade, triggered once by an observer, is a second entrance grammar
 * arguing with the scrubbed one, and two entrances read as a stutter. The
 * arrival IS this plate's reveal now.
 */
export function SpecimenPlate() {
  return (
    <Arrival className="mt-[clamp(48px,8vh,112px)]">
      <a
        href={PRODUCT.href}
        rel="noopener"
        /*
          The aperture, and the only clip on the plate. `none` at rest, which
          matters for more than the no-JS case: an `inset(0)` left applied would
          crop the 3px focus ring this anchor gets from the site's one
          focus-visible rule, and clip the 2px hover lift below.
        */
        style={{ clipPath: "var(--plate-aperture, none)" }}
        className="group relative block bg-specimen-bone text-specimen-ink transition-transform duration-300 ease-out will-change-transform hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
      >
        {/*
          Everything printed ON the slide, in one group, so the specimen can
          resolve as one object after the aperture has finished opening. Not
          positioned, so the marks below still place themselves against the
          anchor at `lg`. The bone panel stays on the anchor and is therefore
          NOT faded: a blank slide is the thing that arrives first.
        */}
        <div style={{ opacity: "var(--plate-copy, 1)" }}>
          {/*
            `lg:pb-[calc(...+64px)]` below reserves room for the analysis marks
            structurally, as padding, rather than hoping the shorter column
            never grows into it. At `lg` the two columns can wrap to different
            numbers of lines at different widths (the right column goes from
            two lines to three between 1280px and 1024px), so a bottom-right
            corner sized only to the *default* padding overlapped the colour dl
            at the narrow end of that range. Reserved space does not depend on
            how the text wraps.
          */}
          <div className="grid gap-8 p-[clamp(28px,5vw,72px)] lg:grid-cols-12 lg:gap-12 lg:pb-[calc(clamp(28px,5vw,72px)+64px)]">
            <div className="lg:col-span-7">
              {/* No eyebrow here. The section's ledger rule already prints
                  "Product 01" and "Shipping October 2026" about 100px above this,
                  and a second label with no hairline under it is just the kicker
                  the whole ledger system exists to replace. */}
              <h3 className="type-display-2" style={{ color: "var(--color-specimen-ink)" }}>
                {PRODUCT.name}
              </h3>

              <p
                className="type-lede mt-6"
                style={{ color: "color-mix(in oklab, var(--color-specimen-ink) 84%, transparent)" }}
              >
                Movement analysis for combat athletes. It watches a round, breaks it into
                positions and transitions, and tells you which one is costing you.
              </p>

              <p
                className="type-data mt-10 inline-flex items-center gap-3 underline decoration-1 underline-offset-4"
                style={{ color: "var(--color-specimen-red-text)" }}
              >
                darce.app
                <span
                  aria-hidden="true"
                  className="inline-block transition-transform duration-300 ease-out group-hover:translate-x-1"
                >
                  &#8594;
                </span>
              </p>
            </div>

            <div className="lg:col-span-5 lg:border-l lg:pl-12" style={{ borderColor: "color-mix(in oklab, var(--color-specimen-ink) 14%, transparent)" }}>
              {/*
                A real specimen label: the three DARCE tokens this plate quotes,
                with chips. Two lines of commentary used to sit here; both told
                the reader what to think about the plate, and both went. These
                are checkable values, which is the only thing that earns mono.
              */}
              {/* Written last, once the slide is seated. This label is the only
                  mono on the plate and the only part of it that is a measured
                  value rather than a claim, which is exactly the part a lab
                  writes on the slide AFTER mounting the sample. */}
              <dl className="space-y-2" style={{ opacity: "var(--plate-label, 1)" }}>
                {[
                  ["Bone", "#F3EFE6"],
                  ["Ink", "#141210"],
                  ["Red", "#C5302A"],
                ].map(([name, hex]) => (
                  <div key={hex} className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="size-3 shrink-0"
                      style={{ background: hex, outline: "1px solid rgba(20,18,16,0.12)" }}
                    />
                    <dt className="sr-only">{name}</dt>
                    <dd
                      className="type-ledger"
                      style={{
                        color: "color-mix(in oklab, var(--color-specimen-ink) 78%, transparent)",
                      }}
                    >
                      {name} {hex}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {/*
            The studio's own analysis marks, appearing over the specimen: a
            strike-arc path, three ticks and a label chip, the same vocabulary
            DARCE's own overlay would use. Static SVG, `pathLength="1"` so the
            dash math never depends on the drawn geometry. `.specimen-mark` and
            `.specimen-mark-label` are defined in globals.css, keyed off this
            plate's existing `group` class, so hovering or focusing anywhere on
            the plate draws them on. Red is for the marks (the token's own
            comment: "marks and large text only"); red-text, already measured
            for small text on bone, is for the label. Under (hover: none) and
            under prefers-reduced-motion the same two classes render fully
            drawn at rest, no transition, no JS: see globals.css for both.

            Two placements, not one. Below `lg` the two columns stack into one,
            so the marks sit in normal flow, one more line after the colour dl:
            "DARCE" alone is wide enough at a phone's width to rule out any
            corner as reliably empty, so flow is what never overlaps, whatever
            the copy does. At `lg` and up the columns run side by side and the
            plate's own bottom padding is empty regardless of which column is
            longer, so the marks move into that strip instead. Either way: an
            annotation on the plate, never a strikethrough on the copy.
          */}
          <div
            aria-hidden="true"
            className="pointer-events-none mx-[clamp(28px,5vw,72px)] mt-8 flex items-center gap-3 pb-[clamp(28px,5vw,72px)] lg:absolute lg:right-[clamp(28px,5vw,72px)] lg:bottom-[clamp(28px,5vw,72px)] lg:mx-0 lg:mt-0 lg:pb-0"
          >
            <svg viewBox="0 0 120 44" fill="none" className="h-auto w-[clamp(84px,9vw,116px)] overflow-visible">
              <path
                className="specimen-mark"
                d="M6 38 C30 40 34 16 54 12 C72 8 88 14 114 6"
                stroke="var(--color-specimen-red)"
                strokeWidth="1.25"
                strokeLinecap="round"
                pathLength="1"
              />
              <line
                className="specimen-mark specimen-mark-tick-1"
                x1="12" y1="37" x2="22" y2="27"
                stroke="var(--color-specimen-red)"
                strokeWidth="1"
                strokeLinecap="round"
                pathLength="1"
              />
              <line
                className="specimen-mark specimen-mark-tick-2"
                x1="56" y1="17" x2="66" y2="5"
                stroke="var(--color-specimen-red)"
                strokeWidth="1"
                strokeLinecap="round"
                pathLength="1"
              />
              <line
                className="specimen-mark specimen-mark-tick-3"
                x1="90" y1="14" x2="100" y2="2"
                stroke="var(--color-specimen-red)"
                strokeWidth="1"
                strokeLinecap="round"
                pathLength="1"
              />
            </svg>
            <span
              className="specimen-mark-label type-ledger whitespace-nowrap border px-1.5 py-0.5"
              style={{
                color: "var(--color-specimen-red-text)",
                borderColor: "color-mix(in oklab, var(--color-specimen-ink) 28%, transparent)",
              }}
            >
              Transition &middot; 0:41
            </span>
          </div>

          {/* One hairline of DARCE red along the foot of the plate. The product's
              mark, used as a rule rather than as decoration.

              It draws itself left to right as the plate seats, which is the same
              gesture and the same origin as `.ledger-line`, the site's signature
              move, printed a hundred pixels above this plate. That is the whole
              argument for the beat: the specimen is not being introduced, it is
              being entered in the log. `scaleX` on a 4px strip costs no layout
              and cannot shift anything under it. */}
          <div
            className="h-1 w-full"
            style={{
              background: "var(--color-specimen-red)",
              transform: "var(--plate-registration, none)",
              transformOrigin: "left",
            }}
          />
        </div>
      </a>
    </Arrival>
  );
}
