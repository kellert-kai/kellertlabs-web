import { DESCRIPTOR } from "@/lib/site";

export default function Home() {
  return (
    <main id="main" className="mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)]">
      <section className="flex min-h-svh flex-col justify-center">
        <div className="flex items-center gap-4 pb-10">
          <span className="type-ledger">01</span>
          <span className="ledger-line" style={{ transform: "scaleX(1)" }} />
          <span className="type-ledger">The Mission</span>
        </div>
        <h1 className="type-display-1 text-chalk">
          A research
          <br />
          studio for
          <br />
          human
          <br />
          performance
        </h1>
        <p className="type-lede mt-10">{DESCRIPTOR}</p>
      </section>
    </main>
  );
}
