import { Reveal } from "@/components/motion";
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
 */
export function SpecimenPlate() {
  return (
    <Reveal className="mt-[clamp(48px,8vh,112px)]">
      <a
        href={PRODUCT.href}
        rel="noopener"
        className="group block bg-specimen-bone text-specimen-ink transition-transform duration-300 ease-out will-change-transform hover:-translate-y-0.5 focus-visible:-translate-y-0.5"
      >
        <div className="grid gap-8 p-[clamp(28px,5vw,72px)] lg:grid-cols-12 lg:gap-12">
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
            <p
              className="type-body"
              style={{ color: "color-mix(in oklab, var(--color-specimen-ink) 74%, transparent)" }}
            >
              DARCE has its own brand, its own voice and its own site. The studio stays out
              of the way.
            </p>
            {/*
              A real specimen label: the three DARCE tokens this plate quotes,
              with chips. It replaces a line of commentary that both overflowed
              the plate and told the reader what to think about it. These are
              checkable values, which is the only thing that earns mono here.
            */}
            <dl className="mt-10 space-y-2">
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

        {/* One hairline of DARCE red along the foot of the plate. The product's
            mark, used as a rule rather than as decoration. */}
        <div className="h-1 w-full" style={{ background: "var(--color-specimen-red)" }} />
      </a>
    </Reveal>
  );
}
