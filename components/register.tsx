import { LedgerRule, MaskLines, Reveal } from "@/components/motion";
import { PoseTelemetry } from "@/components/pose-telemetry";
import { Vignette, type VignetteKind } from "@/components/vignettes/mount";
import { Rail } from "@/components/vignettes/rail-mount";
import { VignetteStatic } from "@/components/vignettes/static";
import { REGISTER, type RegisterLine } from "@/lib/register";

/**
 * The four research lines.
 *
 * Every row is structurally identical: same grid, same four fields, same order.
 * The uniformity is doing work. It makes the three OPEN rows and the one
 * SHIPPING row directly comparable, so the reader draws the conclusion from
 * the table rather than from an adjective.
 *
 * Marked up as a real definition list, because that is what it is. Screen
 * readers get "what exists: nothing" as a term and definition pair rather than
 * two unrelated fragments.
 *
 * Status is carried by type weight, not colour. The site is achromatic and the
 * whole palette argument is that claims are colourless; a green SHIPPING chip
 * would break it and would also be the exact "capability block" costume this
 * format exists to refuse.
 */
export function Register() {
  return (
    <section className="mt-[clamp(112px,16vh,224px)]">
      <LedgerRule fact="4 lines / 1 shipping" />
      <div className="mt-[clamp(24px,4vh,56px)] grid gap-8 lg:grid-cols-12">
        <h2 className="type-display-2 text-chalk lg:col-span-7">
          <MaskLines lines={["Four lines.", "One shipping."]} />
        </h2>
        <Reveal className="lg:col-span-5 lg:pt-2" delay={0.12}>
          <p className="type-body">
            This is what the studio is working on, and what it has not built. Three of
            these four have nothing behind them yet. They are listed anyway, because a
            research agenda you cannot check is a marketing claim in a lab coat.
          </p>
          <p className="type-body mt-5">
            Each line publishes what would prove it wrong.
          </p>
        </Reveal>
      </div>

      {/*
        The four rows, and the one place on the page where the scroll changes
        character. On a wide enough screen, and only there, they stop stacking
        and travel sideways as one pinned chapter: see components/vignettes/
        rail-mount.tsx for the gating and rail.tsx for the mechanic.

        This is an addition, not a layout. Rail renders three wrappers that
        carry no styles of their own until its driver has mounted, measured and
        turned the rail on, so the server output and every case that fails a
        precondition are the vertical stack this section has always been.

        The statuses go down with the children because the rail owes this table
        something back. Read as a stack, the four rows are directly comparable
        and the reader counts three OPEN against one SHIPPING for themselves;
        read as a pinned chapter, no two rows are ever on screen together and
        that count is gone. The rail index prints all four statuses for the
        whole chapter, which is the comparison restored in one line rather than
        the format abandoned.
      */}
      <Rail
        statuses={REGISTER.map((line) => line.status)}
        className="mt-[clamp(48px,8vh,112px)]"
      >
        {REGISTER.map((line, i) => (
          <Row key={line.id} line={line} index={i} />
        ))}
      </Rail>
    </section>
  );
}

/**
 * Which lines get a drawn figure, and which does not.
 *
 * Engineering is deliberately absent. Its evidence is the live telemetry in its
 * own "what exists" field, measured off the engine driving the hero, and a
 * drawn figure beside a measured one would be the one place on this page where
 * a claim and a measurement are dressed the same. The cell is left empty rather
 * than filled, which is also what the line's own status says: the row that has
 * something RUNNING is the row that does not need a drawing.
 */
const VIGNETTE_BY_ID: Record<string, VignetteKind | undefined> = {
  health: "health",
  fitness: "fitness",
  mma: "mma",
};

function Row({ line, index }: { line: RegisterLine; index: number }) {
  const n = String(index + 1).padStart(2, "0");
  const total = String(REGISTER.length).padStart(2, "0");
  const shipping = line.status === "SHIPPING";
  const kind = VIGNETTE_BY_ID[line.id];

  /*
    One grid for all four rows, placed by name rather than by document order,
    because the reading order and the layout disagree on purpose.

    lg:  identity | question          Below lg the four children stack in
         figure   | the three fields  document order, which puts the figure
                                      between the question and the fields.

    The figure sits under the identity column rather than beside the question
    so that the fields keep the full nine columns they have always had. Moving
    them aside for it would have cut each field to about 185px, and three
    columns of body copy at 185px is not a layout, it is a column of hyphens.
  */
  /*
    The row's rule and rhythm are a component class rather than the utilities
    they used to be, and that is a cascade decision rather than a tidying one.
    Tailwind utilities live in @layer utilities, which outranks @layer
    components no matter the specificity, so a `border-t py-[...]` here would
    silently beat the rail's own border and padding overrides and the pinned
    panels would carry a stray hairline and 80px of dead vertical space. Same
    trap the .type-* classes record at the top of globals.css.
  */
  return (
    <Reveal
      as="section"
      className="rail-row"
      delay={Math.min(index, 3) * 0.06}
    >
      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        {/* Identity column. Fixed width, so all four rows align and compare. */}
        <div className="lg:col-span-3 lg:col-start-1 lg:row-start-1">
          <p className="type-ledger">
            Line {n} / {total}
          </p>
          <p className="type-title mt-3 text-chalk">{line.domain}</p>
          <p
            className={`type-ledger mt-5 ${shipping ? "font-semibold text-chalk" : "text-chalk-3"}`}
          >
            {line.status}
          </p>
          <p className="type-ledger mt-1.5">Opened {line.opened}</p>
        </div>

        {/* The question is the headline. No label sits above it. */}
        <h3 className="type-display-3 max-w-[20ch] text-chalk lg:col-span-9 lg:col-start-4 lg:row-start-1">
          {line.question}
        </h3>

        {/*
          The figure. Rendered by the server twin first and swapped for the
          canvas only once the reader has motion enabled, so the box is filled
          from the first paint and the swap costs no layout shift. The twin is
          created HERE, in a server file, and handed to the client mount as a
          prop: rendering it inside the mount would drag the rig and the 23
          keyframes into the entry bundle, which the build gate now fails on by
          name. See components/vignettes/static.tsx.
        */}
        {kind ? (
          <Vignette
            kind={kind}
            fallback={<VignetteStatic kind={kind} />}
            className="max-w-[22rem] lg:col-span-3 lg:col-start-1 lg:row-start-2"
          />
        ) : null}

        <dl className="grid gap-x-8 gap-y-8 md:grid-cols-3 lg:col-span-9 lg:col-start-4 lg:row-start-2">
          <Field term="The position">
            {/*
              Native <details>. The position is the longest field in the row and
              the least load-bearing on a first read, so it folds behind its own
              first sentence and the four rows become scannable. Native, because
              a disclosure built out of state gives up keyboard handling, the
              browser's own find-in-page expansion, and working with JavaScript
              off, in exchange for an animation this site does not want. The
              <dl>, <dt> and <dd> are untouched: the fold lives inside the
              definition, it does not replace it.
            */}
            <details className="position-fold">
              <summary className="type-body text-chalk">{line.positionLead}</summary>
              <p>{line.position}</p>
            </details>
          </Field>
          <Field term="What exists">
            {line.id === "engineering" ? <PoseTelemetry /> : line.exists}
          </Field>
          <Field term="What would close this line">{line.falsifier}</Field>
        </dl>
      </div>
    </Reveal>
  );
}

function Field({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="type-label">{term}</dt>
      <dd className="type-body mt-3 max-w-[42ch]">{children}</dd>
    </div>
  );
}
