"use client";

import { useEffect, useRef } from "react";

import { createAutonomousPlayer } from "@/lib/pose/autonomous";
import { NEUTRAL, STRIDE_LENGTH } from "@/lib/pose/autonomous-keyframes";
import { createRenderer } from "@/lib/pose/renderer";
import { lerpPose, solve } from "@/lib/pose/rig";
import { N, createFrame } from "@/lib/pose/skeleton";

import { surfaceIsLight } from "./click-marks";
import { add, type Tick } from "./ticker";

/**
 * The same chalk body that stars in every section, walking down the page with
 * the reader. One body, everywhere, said literally rather than claimed.
 *
 * WHERE IT STANDS, and why the bottom right.
 *
 * The page's controls are all on the left. The hero's camera button and its
 * network readout sit under the headline in the left seven columns; every
 * register row puts its vignette and that vignette's toggle in the identity
 * column, `lg:col-start-1`, and the pinned rail keeps them there for the whole
 * horizontal chapter. A companion in the bottom left would be standing on a
 * real control for a long stretch of the page. The footer's record lines and
 * its outbound links are left aligned too.
 *
 * The right gutter has nothing in it. At 1024px, the narrowest viewport this
 * mounts at, the shell reserves 46px there and grows to 88px; the figure is
 * about 28px wide at this size, so it stands in the margin rather than on the
 * measure, and what little of it reaches the column is hairline. The one thing
 * that does live bottom right is the specimen plate's analysis marks, which are
 * decoration, aria-hidden, and only in the lower viewport for a narrow band of
 * scroll.
 *
 * IT STEPS OUT OF THE HERO. Two chalk figures on screen at once reads as a
 * duplicate, not a companion, so this is at zero opacity until the hero section
 * has genuinely left (measured, not assumed: the hero is min-h-svh but its
 * content can be taller) and back to zero as the footer arrives. It is never
 * the thing on screen when there is something else to look at.
 *
 * IT IS CAUSED. The walk phase is accumulated scroll delta over a distance per
 * cycle, so scrolling down steps forward, scrolling up steps backward, and a
 * reader who stops gets a figure that settles to a stand rather than one frozen
 * mid stride. Nothing here is on a timer. See DESIGN.md, Motion.
 *
 * It is aria-hidden, pointer-events none, and contains no focusable element:
 * decoration in the strict sense that no content lives in it. Under reduced
 * motion, and below 64rem, this component is never rendered and this chunk is
 * never fetched. See page-fx-mount.tsx.
 */

/* --------------------------------------------------------- the mapping */

/**
 * The figure's own height, in the rig's normalized units, solved once off the
 * reference pose rather than typed. Solved and not measured off the canvas
 * because the canvas is scaled by the renderer's own smoothed fit transform,
 * which is the wrong number to build a distance on.
 */
const FIGURE_SPAN = (() => {
  const f = solve(NEUTRAL, createFrame());
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < N; i++) {
    const y = f.xy[i * 2 + 1];
    if (y < min) min = y;
    if (y > max) max = y;
  }
  return max - min;
})();

/**
 * Scroll distance for one full gait cycle, in VIEWPORT HEIGHTS. 0.527.
 *
 * The scale is the figure's own, not a number anyone picked: take the walker at
 * the size of the reader's viewport and its stride is STRIDE_LENGTH / its own
 * height of that viewport, so one screenful of page is about two strides of
 * walking. STRIDE_LENGTH is itself solved from the two contact poses in
 * autonomous-keyframes.ts, so retiming or retouching the gait moves this with
 * it instead of leaving it quietly wrong.
 *
 * The cadence that falls out is the check that the choice is sane rather than
 * merely tidy: at a 900px viewport a cycle is 474px, so a reader scrolling at a
 * comfortable 600px/s walks the figure at about 2.5 steps per second against
 * the 1.7 the gait is authored at. Near enough that the walk reads as a walk,
 * and a flick reads as hurrying.
 *
 * Note the identity this produces, which is the reason to trust it: figure
 * heights travelled equals viewports scrolled, exactly. That second number is
 * honest and countable too, and it is left off the readout only because it says
 * the same thing twice.
 */
const SCROLL_PER_CYCLE = STRIDE_LENGTH / FIGURE_SPAN;

/**
 * Below this scroll speed the reader has stopped and the figure comes to a
 * stand. Not zero: Lenis decays a flick over a long tail of sub-pixel frames,
 * and a figure still shuffling a pixel at a time is not standing.
 */
const STILL_SPEED = 30; // px per second

/** ~95% of the way to a stand in 330 ms. "Settles", not "stops". */
const SETTLE_TAU = 0.11;

/* -------------------------------------------------------- the appearance */

/** Scroll past the hero's bottom edge before the traveller is fully present. */
const ARRIVE = 180;
/** Distance from the footer's top edge to the viewport bottom at which it goes. */
const DEPART = 220;
/** It never reaches full strength. It accompanies the page, it does not join it. */
const PEAK = 0.9;

/**
 * PRESENT ONLY WHILE IT IS BEING CAUSED.
 *
 * A fixed overlay on a scrolling page crosses every piece of content eventually.
 * This one crossed the section ledger rules, whose facts are right aligned to
 * the same edge it stands on, and `STEPS 23` printed straight through
 * `33 POINTS / 4 READINGS`. Nudging the box does not fix that: as the page
 * scrolls, every right aligned line passes through every y, so there is no
 * corner that is permanently empty.
 *
 * The fix is the site's own doctrine rather than a coordinate. Motion is caused,
 * never ambient, and nothing decorative may sit on top of text the reader is
 * reading. So the walker exists while the reader is scrolling, which is the only
 * time it has anything to say, and withdraws about a second after they stop,
 * which is the moment they start reading. A collision now lasts as long as the
 * reader is moving past the thing it collided with.
 *
 * It also settles to a stand BEFORE it goes, so the last thing seen is a figure
 * standing rather than one dissolving mid stride.
 */
const IDLE_HOLD = 0.9; // seconds of stillness before it withdraws
const IDLE_FADE = 0.45; // seconds to fade out, and back in on the next scroll
/** The bone by bone entrance, once, the first time it walks on. */
const INTRO_SECONDS = 1.1;

/** How often the surface under the figure is tested. 5 Hz, never per frame. */
const PROBE_SECONDS = 0.2;
/** Chalk to ink and back, fast enough to keep up with a flick past the plate. */
const INK_TAU = 0.12;

const CHALK: readonly [number, number, number] = [242, 244, 245];
const INK: readonly [number, number, number] = [8, 9, 10];

type Rgb = readonly [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number) =>
  `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(
    a[2] + (b[2] - a[2]) * t,
  )})`;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function Traveler() {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const readout = readoutRef.current;
    if (!box || !canvas || !readout) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const renderer = createRenderer(canvas);
    const player = createAutonomousPlayer();
    const frame = createFrame();

    /** Gait cycles walked. Signed while accumulating, floored at zero. */
    let cycles = 0;
    /** Last printed step count, so the text node is written only on a change. */
    let steps = -1;
    /** Eased 0..1. 1 while the page is moving, 0 while it is not. */
    let gait = 0;
    /** Seconds the page has been still. Drives the withdrawal, see IDLE_HOLD. */
    let idle = 0;

    let scrollY = 0;
    let started = false;

    let intro = 0;
    let drawn = false;
    let blank = true;
    let sized = false;

    /* Document geometry, measured on mount and whenever the page changes
       height. Never per frame: the whole point of the shared ticker is that no
       subscriber forces a layout inside the loop. */
    let heroBottom = 0;
    let footerTop = Infinity;
    let probeX = 0;
    let probeY = 0;
    let dirty = true;

    let shown = -1;
    let ink = 0;
    let inkTarget = 0;
    let inkKey = -1;
    let inkStyle = "";
    let probeAge = PROBE_SECONDS;

    const measure = (y: number) => {
      // The hero is the first section of the page's main element. Read rather
      // than assumed: `min-h-svh` is a floor, and at large type the headline
      // plus the camera controls can push it taller than the viewport.
      const hero = document.querySelector("#main")?.firstElementChild ?? null;
      const foot = document.querySelector("footer");
      heroBottom = hero ? hero.getBoundingClientRect().bottom + y : window.innerHeight;
      footerTop = foot ? foot.getBoundingClientRect().top + y : Infinity;
      // The box is fixed, so its viewport position is stable between resizes
      // and this is the only place the probe point needs computing.
      const rect = box.getBoundingClientRect();
      probeX = rect.left + rect.width / 2;
      probeY = rect.top + rect.height * 0.45;
    };

    const onFrame = (tk: Tick) => {
      if (dirty) {
        dirty = false;
        measure(tk.scrollY);
      }

      /* ---------------------------------------------- the page walks it */

      const delta = started ? tk.scrollY - scrollY : 0;
      started = true;
      scrollY = tk.scrollY;

      cycles += delta / (tk.vh * SCROLL_PER_CYCLE);
      // A reader at the very top has not walked backwards past the start; they
      // have gone back to where the figure was standing. The floor also keeps
      // the readout at STEPS 0 there, which is the number the Mission section's
      // own ledger prints about the figure that never takes one.
      if (cycles < 0) cycles = 0;

      /*
        STEPS. Half a cycle is one step, and that is a fact about the authored
        gait rather than a convention: SEGMENTS.walk runs contact, passing,
        contact, passing, and STRIDE_LENGTH is solved as the sum of exactly two
        ankle spreads, one per contact. So two steps per cycle, and a step is
        complete when the figure reaches the next contact pose.

        Floored, never rounded. A count of completed things must not include
        the one in progress, and the same rule run backwards is what makes
        scrolling up un-count a step the reader is walking back out of.

        No metres, and no other real world unit. Converting this to a distance
        needs an assumed human height, which is an assumption and not a
        measurement, and mono on this site is reserved for values a reader can
        check. Steps are countable by watching.
      */
      const count = Math.floor(cycles * 2);
      if (count !== steps) {
        steps = count;
        readout.textContent = `STEPS ${count}`;
      }

      /* ------------------------------------------------------ the settle */

      const speed = tk.dt > 0 ? Math.abs(delta) / tk.dt : 0;
      const moving = speed > STILL_SPEED;
      const target = moving ? 1 : 0;
      gait += (target - gait) * (1 - Math.exp(-tk.dt / SETTLE_TAU));
      if (target === 0 && gait < 0.0008) gait = 0;

      /* --------------------------------------------------- is it on show */

      // Time since the reader last moved the page, which drives the withdrawal
      // above. Reset on every moving frame so a slow, continuous scroll never
      // fades; only actually stopping does.
      idle = moving ? 0 : idle + tk.dt;
      const present = clamp01(1 - (idle - IDLE_HOLD) / IDLE_FADE);

      const arrived = clamp01((tk.scrollY - heroBottom) / ARRIVE);
      const leaving = clamp01((footerTop - tk.scrollY - tk.vh) / DEPART);
      const opacity = arrived * leaving * present * PEAK;

      if (Math.abs(opacity - shown) > 0.004 || (opacity === 0) !== (shown === 0)) {
        shown = opacity;
        box.style.opacity = opacity.toFixed(3);
      }

      if (opacity === 0) {
        // Off screen in every sense: no pose, no solve, no draw. The four
        // arithmetic lines above still run, so the walk stays true to the
        // scroll and the figure re-enters where the page left it.
        if (!blank) {
          blank = true;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
        return;
      }
      blank = false;

      /* ------------------------------------------------ what it is on */

      probeAge += tk.dt;
      if (probeAge >= PROBE_SECONDS) {
        probeAge = 0;
        inkTarget = surfaceIsLight(probeX, probeY) ? 1 : 0;
      }
      ink += (inkTarget - ink) * (1 - Math.exp(-tk.dt / INK_TAU));

      /* ---------------------------------------------------------- draw */

      // The gait itself walks on the spot, so the phase is the whole of it.
      // poseAtSegment wraps u, and both ends of the walk window are the
      // identical contact pose, so any cycle count is a valid phase.
      const walking = player.poseAtSegment("walk", cycles);
      // Blended back toward the reference pose as the settle runs, in POSE
      // space and before solve, which scissors the legs closed and drops the
      // arms in one anatomically consistent move. Freezing the walk frame
      // instead leaves a figure balanced on one heel with a foot in the air,
      // which reads as a stopped animation rather than as someone stopping.
      solve(gait > 0.999 ? walking : lerpPose(NEUTRAL, walking, gait), frame);

      if (!sized) {
        sized = true;
        renderer.resize();
      }
      intro = Math.min(1, intro + tk.dt / INTRO_SECONDS);
      // dt 0 on the very first draw so the fit transform snaps to the box
      // instead of easing in from nothing.
      renderer.draw(frame, { mode: "idle", intro, dt: drawn ? tk.dt : 0 });
      drawn = true;

      /*
        Contrast. The renderer's idle palette is chalk, which is correct
        everywhere on this page except across the specimen plate, where a chalk
        figure on bone is no figure at all. Rather than a second palette, the
        drawn pixels are recoloured in place: `source-in` with a flat fill keeps
        every alpha the renderer produced, the trail and the ground hairline
        included, and replaces only the colour. The dark end is the page's own
        void, not the specimen's ink: the specimen tokens live in
        specimen-plate.tsx and this does not need them.
      */
      const key = Math.round(ink * 32);
      if (key !== inkKey) {
        inkKey = key;
        const t = key / 32;
        inkStyle = mix(CHALK, INK, t);
      }
      if (key > 0) {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = inkStyle;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
      }
    };

    /*
      One subscription, held for the life of the component rather than added and
      dropped like the click marks'. A scroll-caused figure has to see every
      frame's scrollY to know it has stopped, and the cheap frames above are the
      price of that. The ticker's own gates still hold, and they are the ones
      that matter: it parks entirely while the tab is hidden and while the
      camera is requesting, loading or live, so this never competes with wasm
      inference for the main thread.
    */
    const unsubscribe = add({ el: box, onFrame });

    const markDirty = () => {
      dirty = true;
    };
    window.addEventListener("resize", markDirty);
    // The document changing height under a stationary viewport moves the
    // footer, which is one end of the fade. A disclosure opening does exactly
    // that. Same two dirty sources the ticker keeps for its own geometry.
    const ro = new ResizeObserver(markDirty);
    ro.observe(document.body);

    return () => {
      unsubscribe();
      ro.disconnect();
      window.removeEventListener("resize", markDirty);
      renderer.destroy();
    };
  }, []);

  /*
    bottom-20 rather than the viewport edge: the register rail's pinned chapter
    puts its own progress strip across the bottom ~60px of the viewport for a
    long stretch of the page, and a companion standing on an instrument is a
    collision. 80px clears it. Everywhere else the figure stands on its own
    ground hairline with air under it, which is what it does in every other
    section of this site too.

    right-3 rather than the shell's own gutter: the gutter is 46px at 1024 and
    88px at 1512, the figure is about 28px wide, and pinning the 96px box three
    pixels off the edge is what puts the body in the margin instead of on the
    measure.
  */
  return (
    <div
      ref={boxRef}
      aria-hidden="true"
      style={{ opacity: 0 }}
      className="pointer-events-none fixed right-3 bottom-20 z-40 w-24 select-none"
    >
      <canvas ref={canvasRef} className="block h-24 w-24" />
      {/*
        The payoff, and the only mono this effect earns. Real DOM text rather
        than something painted into the canvas, so it inherits the site's own
        mono and its tabular figures and never reflows as the count climbs.

        Left at chalk-3 rather than crossing to ink with the figure. The plate's
        right edge always falls somewhere inside this 96px box, whatever the
        viewport, so the count is the one part of the traveller that can be over
        bone and over graphite at the same time. chalk-3 is the value in the
        ramp that survives both, 5.0:1 on void and 3.4:1 on bone. Flipping it
        with the figure was tried and is worse: it makes whichever characters
        hang past the plate's edge disappear completely.
      */}
      <span ref={readoutRef} className="type-ledger mt-1 block text-right" />
    </div>
  );
}
