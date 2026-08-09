import { HeroFigureLazy } from "@/components/hero-figure-lazy";
import { LedgerRule, MaskLines, Reveal } from "@/components/motion";
import { Register } from "@/components/register";
import { SpecimenPlate } from "@/components/specimen-plate";
import { Vision } from "@/components/vision";
import { VisionStatic } from "@/components/vision-static";
import { PoseSvg } from "@/components/pose-svg";
import { ACN, REGISTERED_ON } from "@/lib/site";
import { REGISTER, SHIPPING_COUNT } from "@/lib/register";

const SHELL = "mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)]";

export default function Home() {
  return (
    <main id="main">
      {/* ------------------------------------------------------------------
          Hero. The figure is the protagonist and it overlaps the headline
          rather than sitting beside it: boxing them into separate columns
          shrinks both and makes the page look templated.
      ------------------------------------------------------------------- */}
      <section className={`relative flex min-h-svh flex-col justify-center py-24 ${SHELL}`}>
        <LedgerRule
          fact={`1 studio · ${REGISTER.length} lines · ${SHIPPING_COUNT} shipping`}
          className="pb-[clamp(24px,4vh,56px)]"
        />

        {/*
          The LCP element. Server-rendered at full opacity with no entrance
          animation: an h1 that starts at opacity 0 is not counted as painted
          until the animation runs, which turns LCP into hydration time plus
          animation delay. That is the most common way animated marketing sites
          quietly fail LCP.
        */}
        <h1 className="type-display-1 relative z-10 text-chalk">
          A research
          <br />
          studio for
          <br />
          human
          <br />
          performance
        </h1>

        {/*
          One figure instance, repositioned by CSS. Rendering a desktop copy and
          a mobile copy meant two canvases, two renderers and two loops, with
          one of them permanently display:none.

          Below md it takes its own band under the headline. From md up it goes
          absolute and overlaps the headline's trailing edge, which is the
          composition: a thin line figure crossing display type. 32% rather than
          38% because the headline now runs nearly the full container width.
        */}
        <div
          className="pointer-events-none relative mt-10 aspect-3/4 w-full md:absolute md:right-[clamp(20px,4.5vw,88px)] md:top-1/2 md:z-20 md:mt-0 md:aspect-2/3 md:w-[30%] md:max-w-[400px] md:-translate-y-1/2"
          aria-hidden="true"
        >
          <HeroFigureLazy placeholder={<PoseSvg className="absolute inset-0 h-full w-full" />} />
        </div>
      </section>

      {/* ------------------------------------------------------------------
          The Mission. The largest type on the site, and completely still.
          This is the room going quiet after the hero.
      ------------------------------------------------------------------- */}
      <section className={`mt-[clamp(112px,16vh,224px)] ${SHELL}`}>
        <LedgerRule fact="The mission" />
        <div className="mt-[clamp(24px,4vh,56px)] grid gap-10 lg:grid-cols-12">
          <h2 className="type-display-2 text-chalk lg:col-span-7">
            <MaskLines
              lines={["Most of what", "the body does", "goes unrecorded."]}
            />
          </h2>
          <Reveal className="lg:col-span-5 lg:pt-3" delay={0.14}>
            <p className="type-body">
              You can count steps, heart rate and hours asleep. You cannot count whether
              your hip turned before your shoulder, or which rep was the one where the form
              went. The interesting part of human performance is the part nobody writes
              down.
            </p>
            <p className="type-body mt-5">
              Kellert Labs exists to make movement measurable on hardware people already
              own, without sending a body to a server.
            </p>
          </Reveal>
        </div>
      </section>

      <div className={SHELL}>
        <Register />
      </div>

      {/* ------------------------------------------------------------------
          The Vision. The section that has to produce the "oh". One body,
          four readings, and the figure never changes while the reading does.
      ------------------------------------------------------------------- */}
      <section className={`mt-[clamp(112px,16vh,224px)] ${SHELL}`}>
        <LedgerRule fact="33 points · 4 readings" />
        <div className="mt-[clamp(24px,4vh,56px)] grid gap-10 lg:grid-cols-12">
          <h2 className="type-display-2 text-chalk lg:col-span-7">
            <MaskLines lines={["One body.", "Four readings."]} />
          </h2>
          <Reveal className="lg:col-span-5 lg:pt-3" delay={0.14}>
            <p className="type-body">
              The same thirty three points describe a squat, a gait cycle, a jab and a limp.
              The domains look unrelated. The substrate is identical.
            </p>
            <p className="type-body mt-5">
              Build the substrate once, properly, on hardware people already own, and the
              domains stop being four problems.
            </p>
          </Reveal>
        </div>
      </section>

      <div className={SHELL}>
        <Vision fallback={<VisionStatic />} />
      </div>

      {/* ------------------------------------------------------------------
          The product.
      ------------------------------------------------------------------- */}
      <section className={`mt-[clamp(112px,16vh,224px)] ${SHELL}`}>
        <LedgerRule index="Product 01" fact="Shipping October 2026" />
        <SpecimenPlate />
      </section>

      {/* ------------------------------------------------------------------
          About. Makes the solo founder read as deliberate, not as a shortfall.
      ------------------------------------------------------------------- */}
      <section className={`mt-[clamp(112px,16vh,224px)] ${SHELL}`}>
        <LedgerRule fact={`1 person · ACN ${ACN}`} />
        <div className="mt-[clamp(24px,4vh,56px)] grid gap-10 lg:grid-cols-12">
          <h2 className="type-display-2 text-chalk lg:col-span-7">
            <MaskLines lines={["One person,", "on purpose."]} />
          </h2>
          <Reveal className="lg:col-span-5 lg:pt-3" delay={0.14}>
            <p className="type-body">
              Kellert Labs is Kai Kellert. Engineer, and a combat athlete long enough to
              know what a coach actually says, and how little of it survives the drive home.
            </p>
            <p className="type-body mt-5">
              The studio stays one person until the measurement is good enough to be worth a
              second.
            </p>
            <p className="type-ledger mt-8">
              Registered {REGISTERED_ON.replace(/-/g, ".")} &nbsp;·&nbsp; Australia
            </p>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
