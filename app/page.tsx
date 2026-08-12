import { HeroFigureLazy } from "@/components/hero-figure-lazy";
import { LedgerRule, MaskLines, Reveal } from "@/components/motion";
import { Register } from "@/components/register";
import { SpecimenPlate } from "@/components/specimen-plate";
import { Vision } from "@/components/vision";
import { VisionStatic } from "@/components/vision-static";
import { Vignette } from "@/components/vignettes/mount";
import { VignetteStatic } from "@/components/vignettes/static";
import { PoseSvg } from "@/components/pose-svg";
import { FIGURE_FILL } from "@/lib/hero-layout";
import { ACN, REGISTERED_ON } from "@/lib/site";
import { REGISTER, SHIPPING_COUNT } from "@/lib/register";

const SHELL = "mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)]";

export default function Home() {
  return (
    <main id="main">
      {/* ------------------------------------------------------------------
          Hero. Two columns from lg: the headline and the camera controls stack
          down the left seven, the figure stands in the right five. It used to
          be one column with the figure absolutely positioned over the type,
          which read as an art-directed overlap on a wide screen and as a stick
          figure standing on the word PERFORMANCE everywhere else.

          `content-center` is load-bearing. Without it the two left-hand rows
          stretch to fill min-h-svh and the button drifts two hundred pixels
          below the headline it belongs to.
      ------------------------------------------------------------------- */}
      <section
        className={`relative grid min-h-svh content-center items-center gap-x-10 gap-y-[clamp(28px,5vh,64px)] py-24 lg:grid-cols-12 ${SHELL}`}
      >
        <div className="lg:col-start-1 lg:col-span-7 lg:row-start-1">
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
          <h1 className="type-display-1 text-chalk">
            A research
            <br />
            studio for
            <br />
            human
            <br />
            performance
          </h1>
        </div>

        {/*
          The figure places itself into the grid's right-hand column and emits
          the camera controls into the cell under the headline, which is why it
          is not wrapped in a box here. Its geometry lives in lib/hero-layout.ts,
          shared with the canvas and the lazy placeholder.
        */}
        <HeroFigureLazy placeholder={<PoseSvg className={FIGURE_FILL} />} />
      </section>

      {/* ------------------------------------------------------------------
          The Mission. The largest type on the site, and motionless until the
          reader scrolls it. The figure in the right column is scrubbed by
          scroll position across settle, squat, press and lunge, and the
          wearable ledger under it counts what a wrist would have recorded of
          that chain. Nothing here loops beside the type: motion is caused,
          never ambient (DESIGN.md, Motion).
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
            {/*
              The demonstration of the paragraph above it, and the reason this
              section is no longer still. The twin is rendered here, on the
              server, and handed down as a prop: rendering it inside the client
              mount would pull the rig and the keyframes into the entry bundle,
              which is the mistake components/vision-static.tsx records and the
              build gate now fails on by name.
            */}
            <Vignette
              kind="mission"
              fallback={<VignetteStatic kind="mission" />}
              className="mt-[clamp(32px,5vh,56px)] max-w-[22rem]"
            />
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
          </Reveal>
        </div>
      </section>

      <div className={SHELL}>
        <Vision fallback={<VisionStatic />} />
      </div>

      {/* ------------------------------------------------------------------
          The product. The one thing on the page that shipped, and the first
          step down from the horizontal chapter above it.

          The plate arrives under a lens: scrubbed by its own scroll progress,
          it opens from a narrower blank slide into exactly the measure of the
          ledger rule printed here, the specimen resolves onto it, the product's
          red hairline draws across the foot the way that rule draws, and the
          mono colour label is written last. All of it is finished by progress
          0.30 and the plate is centred at 0.50, so nothing is ever moving while
          it is being read. The mapping lives in components/vignettes/arrival.tsx
          and every resting value lives in components/specimen-plate.tsx.
      ------------------------------------------------------------------- */}
      <section className={`mt-[clamp(112px,16vh,224px)] ${SHELL}`}>
        <LedgerRule index="Product 01" fact="Shipping October 2026" />
        <SpecimenPlate />
      </section>

      {/* ------------------------------------------------------------------
          About. Makes the solo founder read as deliberate, not as a shortfall.

          DELIBERATELY UNANIMATED, and this is the decision, not the omission.
          The page escalates to the pinned horizontal chapter, steps down to the
          plate's scrubbed arrival, and has to come to rest here. Nothing on
          this page is scrubbed by scroll except the vignettes, the pin and the
          plate; this is the last section and the only one with no instrument in
          it, which is precisely what makes it read as settling. Adding "one
          restrained scroll-linked touch" would make the page's final gesture
          another animation, and a section whose argument is that the studio is
          quiet and small does not get to demonstrate that by moving.

          The entrance grammar it already has is enough and is caused: the
          ledger rule draws, the headline masks up per line, the body rises
          16px, and then the page stops. If a future change wants motion here,
          the question to answer first is what caused it. See DESIGN.md, Motion.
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
