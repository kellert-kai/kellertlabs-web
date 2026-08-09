import { PoseSvg } from "@/components/pose-svg";
import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { READINGS } from "@/lib/pose/readings";
import { createFrame } from "@/lib/pose/skeleton";

/**
 * The Vision section without the pin: four stacked frames in document order.
 *
 * A Server Component, deliberately. It was briefly rendered from inside the
 * client-side reduced-motion switch, which pulled the rig, the 23 keyframes,
 * the readings and the SVG renderer into the initial bundle and blew the JS
 * budget by 11KB. Rendered on the server and passed down as children, all of
 * that stays server side and the client ships the switch alone.
 *
 * This is also what a visitor with JavaScript disabled sees.
 */
export function VisionStatic() {
  const player = createAutonomousPlayer();

  return (
    <div className="mt-[clamp(48px,8vh,112px)] space-y-[clamp(48px,8vh,96px)]">
      {READINGS.map((reading, i) => {
        // Four distinct moments, so these read as one body doing different
        // things rather than one pose repeated four times.
        const frame = player.sample((i / READINGS.length) * player.duration + 3.2, createFrame());
        return (
          <section key={reading.id} className="grid items-center gap-8 lg:grid-cols-12">
            <div className="relative aspect-square w-full max-w-[380px] lg:col-span-5">
              <PoseSvg frame={frame} idPrefix={`vs-${reading.id}`} className="h-full w-full" />
            </div>
            <div className="lg:col-span-7">
              <p className="type-ledger">
                Reading {i + 1} / {READINGS.length} &nbsp;·&nbsp; {reading.domain}
              </p>
              <h3 className="type-display-3 mt-4 text-chalk">{reading.title}</h3>
              <p className="type-body mt-5 max-w-[42ch]">{reading.body}</p>
            </div>
          </section>
        );
      })}
    </div>
  );
}
