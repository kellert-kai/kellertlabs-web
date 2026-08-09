import { HeroFigureLazy } from "@/components/hero-figure-lazy";

export default function Home() {
  return (
    <main id="main">
      <section className="relative mx-auto flex min-h-svh max-w-[1512px] flex-col justify-center px-[clamp(20px,4.5vw,88px)] py-24">
        <div className="flex items-center gap-4 pb-[clamp(24px,4vh,56px)]">
          <span className="type-ledger">00</span>
          <span className="ledger-line" style={{ transform: "scaleX(1)" }} />
          <span className="type-ledger">Kellert Labs</span>
        </div>

        {/*
          The LCP element. Server-rendered at full opacity with no entrance
          animation: an h1 that starts at opacity 0 is not counted as painted
          until the animation runs, which turns LCP into hydration time plus
          animation delay. That is the most common way animated marketing sites
          quietly fail LCP.

          The headline is full-bleed by design, so the figure overlaps it rather
          than sitting beside it. A thin line figure crossing display type is the
          composition; boxing them into separate columns would shrink both and
          make the page look templated.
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
          The figure's box is reserved by aspect-ratio before anything mounts, so
          the SVG placeholder, the canvas, and the later camera UI all occupy
          identical space and CLS stays at zero.
        */}
        <div
          className="pointer-events-none absolute right-[clamp(20px,4.5vw,88px)] top-1/2 z-20 hidden aspect-3/4 w-[38%] max-w-[520px] -translate-y-1/2 md:block"
          aria-hidden="true"
        >
          <HeroFigureLazy />
        </div>

        {/* Below md the figure gets its own band rather than overlapping. */}
        <div className="relative mt-10 aspect-3/4 w-full md:hidden" aria-hidden="true">
          <HeroFigureLazy />
        </div>
      </section>
    </main>
  );
}
