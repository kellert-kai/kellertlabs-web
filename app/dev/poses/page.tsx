import { notFound } from "next/navigation";

import { PoseSvg } from "@/components/pose-svg";
import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { KEYFRAMES } from "@/lib/pose/autonomous-keyframes";
import { solve } from "@/lib/pose/rig";
import { createFrame } from "@/lib/pose/skeleton";

/**
 * Dev-only contact sheet for the autonomous loop.
 *
 * The canvas renderer is hard to inspect from a headless harness (rAF is gated
 * on visibility and the tab reports itself hidden), and eyeballing a 22 second
 * animation is a poor way to find a limb bending the wrong way. This renders
 * every keyframe, plus an even sampling across the whole loop, as static SVG
 * through the same treatment constants. Broken anatomy is obvious in one look.
 *
 * Not reachable in production.
 */
export const metadata = { robots: { index: false, follow: false } };

const SAMPLES = 28;

/**
 * `?from=13&to=22` slices the keyframe grid, and `?samples=0` drops the sampled
 * row. Both exist because verification harnesses cannot always scroll, so being
 * able to bring a specific movement into the first viewport is the difference
 * between checking the jab and guessing about it.
 */
export default async function DevPoses({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; samples?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();

  const sp = await searchParams;
  const from = Math.max(0, Number(sp.from ?? 0) || 0);
  const to = Math.min(KEYFRAMES.length, Number(sp.to ?? KEYFRAMES.length) || KEYFRAMES.length);
  const sampleCount = sp.samples === undefined ? SAMPLES : Math.max(0, Number(sp.samples) || 0);

  const player = createAutonomousPlayer();

  const keyframes = KEYFRAMES.slice(from, to).map((p, i) => ({
    label: `K${String(from + i).padStart(2, "0")}`,
    frame: solve(p, createFrame()),
    key: `k${from + i}`,
  }));

  const sampled = Array.from({ length: sampleCount }, (_, i) => {
    const t = (i / sampleCount) * player.duration;
    return {
      label: `${t.toFixed(1)}s`,
      frame: player.sample(t, createFrame()),
      key: `s${i}`,
    };
  });

  return (
    <main className="mx-auto max-w-[1512px] px-8 py-16">
      <h1 className="type-display-3 text-chalk">Autonomous loop</h1>
      <p className="type-body mt-4">
        {KEYFRAMES.length} keyframes, {player.duration.toFixed(1)}s loop. Showing {from} to{" "}
        {to}. Every figure uses the same treatment constants as the canvas renderer.
      </p>

      <Grid title={`Keyframes ${from} to ${to}`} items={keyframes} />
      {sampleCount > 0 && (
        <Grid title={`Sampled across the loop (${sampleCount} frames)`} items={sampled} />
      )}
    </main>
  );
}

function Grid({
  title,
  items,
}: {
  title: string;
  items: Array<{ label: string; frame: ReturnType<typeof createFrame>; key: string }>;
}) {
  return (
    <section className="mt-16">
      <div className="flex items-center gap-4 pb-6">
        <span className="type-ledger">{title}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4">
        {items.map((it) => (
          <figure key={it.key} className="border border-line p-2">
            <PoseSvg frame={it.frame} idPrefix={it.key} className="h-[200px] w-full" />
            <figcaption className="type-ledger pt-2 text-center">{it.label}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
