import { LedgerRule, MaskLines, Reveal } from "@/components/motion";
import { PoseTelemetry } from "@/components/pose-telemetry";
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

      <div className="mt-[clamp(48px,8vh,112px)]">
        {REGISTER.map((line, i) => (
          <Row key={line.id} line={line} index={i} />
        ))}
      </div>
    </section>
  );
}

function Row({ line, index }: { line: RegisterLine; index: number }) {
  const n = String(index + 1).padStart(2, "0");
  const total = String(REGISTER.length).padStart(2, "0");
  const shipping = line.status === "SHIPPING";

  return (
    <Reveal
      as="section"
      className="border-t border-line py-[clamp(40px,6vh,80px)] first:border-t-0"
      delay={Math.min(index, 3) * 0.06}
    >
      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-12">
        {/* Identity column. Fixed width, so all four rows align and compare. */}
        <div className="lg:col-span-3">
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
        <div className="lg:col-span-9">
          <h3 className="type-display-3 max-w-[20ch] text-chalk">{line.question}</h3>

          <dl className="mt-10 grid gap-x-8 gap-y-8 md:grid-cols-3">
            <Field term="The position">{line.position}</Field>
            <Field term="What exists">
              {line.id === "engineering" ? <PoseTelemetry /> : line.exists}
            </Field>
            <Field term="What would close this line">{line.falsifier}</Field>
          </dl>
        </div>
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
