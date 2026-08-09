"use client";

import { useEffect, useRef } from "react";

import { composedStillFrame, createAutonomousPlayer } from "@/lib/pose/autonomous";
import { createRenderer, type RenderMode } from "@/lib/pose/renderer";
import { createFrame } from "@/lib/pose/skeleton";

/**
 * The hero figure.
 *
 * This component holds the ONLY React state in the whole pose feature, and it
 * changes about five times per session. Landmarks never enter React state, a
 * ref read during render, or a MotionValue: the renderer and (later) the pose
 * engine own the per-frame path entirely, writing straight to the canvas.
 *
 * The rAF loop is deliberately allowed to be throttled when the tab is hidden.
 * That is the opposite of the sibling's count-up.tsx, which uses setInterval
 * precisely because a counter must finish in a background tab. This loop does
 * not need to complete, it only needs to not drift, so rAF is correct here and
 * the setInterval pattern must not be copied across.
 */
export function HeroFigure() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = createRenderer(canvas);
    const frame = createFrame();
    const player = createAutonomousPlayer();

    const mode: RenderMode = "idle";
    let raf = 0;
    let last = 0;
    let introStart = 0;
    let running = false;
    // Loop time advances only while the loop runs, so scrolling away and back
    // resumes the movement rather than jumping to wherever wall-clock landed.
    let loopTime = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!last) last = now;
      // Clamp dt so returning to a backgrounded tab does not arrive as one huge
      // step that snaps the fit transform, wipes the trail, and teleports the
      // figure through half the loop.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      loopTime += dt;
      if (!introStart) introStart = now;
      const intro = Math.min(1, (now - introStart) / 1400);
      player.sample(loopTime, frame);
      renderer.draw(frame, { mode, intro, dt });
    };

    const start = () => {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    // Paint one composed frame immediately, before any gate is consulted. The
    // lazy placeholder unmounts the moment this component mounts, so without
    // this there is a window (a frame, or the whole session in a background
    // tab) where the hero is an empty rectangle.
    composedStillFrame(frame);
    renderer.resize();
    renderer.draw(frame, { mode, intro: 1, dt: 0 });

    // Under reduced motion, that single composed frame is the whole render. A
    // slowed loop is not the same thing as no motion.
    if (renderer.reducedMotion) return () => renderer.destroy();

    // Two independent gates. BOTH must be open for the loop to run, and each is
    // tracked separately: an earlier version restarted on `visibilitychange`
    // without re-checking intersection, so returning to the tab would spin the
    // loop even with the figure scrolled far off screen.
    let onScreen = false;
    let visible = !document.hidden;
    const sync = () => (onScreen && visible ? start() : stop());

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      },
      { threshold: 0.15 },
    );
    io.observe(canvas);

    const onVis = () => {
      visible = !document.hidden;
      // Reset the clock so a long time in the background does not arrive as one
      // enormous dt on the first frame back.
      last = 0;
      sync();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      renderer.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      // Decorative. A blind user gains nothing from a described stick figure,
      // and verbose alt text here would be noise. The camera BUTTON is the
      // accessible surface, and it carries a real name and a live status region.
      aria-hidden="true"
      className="absolute inset-0 h-full w-full"
    />
  );
}
