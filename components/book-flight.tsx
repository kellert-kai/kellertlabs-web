"use client";

import { useEffect } from "react";

const FLY = 700;
const BACK = 600;
const EASE = "cubic-bezier(0.65,0,0.35,1)";
const LAND = "cubic-bezier(0.22,1,0.36,1)";
// A drag turns the book DRAG radians a pixel. Let go, it keeps its spin and
// eases over SETTLE ms back into the slow DRIFT (rad/ms); a throw is capped
// at MAX (rad/ms).
const DRAG = 0.009;
const DRIFT = 0.00028;
const SETTLE = 1100;
const MAX = 0.02;
const STEP = Math.PI / 12; // an arrow key's turn

type Box = { x: number; y: number; w: number; h: number };
type Q = [number, number, number, number]; // w, x, y, z

const cardOf = (slug: string) =>
  document.querySelector<HTMLElement>(`.stack-card[data-book="${slug}"]`);

/** The card's cover, where it is drawn, if any of it is on screen. */
function coverBox(card: HTMLElement): Box | null {
  // Another book was picked meanwhile: this card is hidden, so no landing.
  if (getComputedStyle(card).visibility === "hidden") return null;
  const c = card.querySelector(".card-cover")!.getBoundingClientRect();
  if (!c.width || c.bottom < 0 || c.top > innerHeight) return null;
  return { x: c.left, y: c.top, w: c.width, h: c.height };
}

const mul = (a: Q, b: Q): Q => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
/** A turn by |(x, y)| radians about the screen axis (x, y, 0). */
function turn(x: number, y: number): Q {
  const a = Math.hypot(x, y);
  if (!a) return [1, 0, 0, 0];
  const s = Math.sin(a / 2) / a;
  return [Math.cos(a / 2), x * s, y * s, 0];
}
function css(q: Q) {
  if (q[0] < 0) q = q.map((v) => -v) as Q; // the short way round
  const w = Math.max(-1, Math.min(1, q[0] / Math.hypot(...q)));
  const s = Math.sqrt(1 - w * w);
  if (s < 1e-6) return "none";
  return `rotate3d(${q[1] / s},${q[2] / s},${q[3] / s},${2 * Math.acos(w)}rad)`;
}

/**
 * What the reading card cannot do in CSS alone.
 *
 * The glide: the book flies out of the picked book's cover on its card into
 * the card's dark panel while the card itself grows from that cover, and
 * back the same way on any close (beforetoggle), the cover on the card
 * hidden meanwhile (.stack-card[data-open]).
 *
 * The float: once open the book drifts and turns slowly, as if weightless.
 * A drag or a swipe on the panel spins it about the screen axis across the
 * drag, and on release it keeps that spin and eases back into the slow turn.
 * The arrow keys turn it a step. Only the open book runs a frame loop, and
 * only while it is open. With reduced motion there is no glide, no drift and
 * no momentum: the book turns only while it is dragged or keyed.
 *
 * A second click on the book already out of the pile opens it too. Without
 * script "Open the book" still opens and closes the card on its own.
 */
export function BookFlight() {
  useEffect(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");

    // ---- The float, for the one open book. -------------------------------
    type Live = {
      pop: HTMLElement;
      spin: HTMLElement;
      bob: HTMLElement;
      open: HTMLInputElement | null; // the book opened to its pages
      q: Q;
      v: [number, number]; // spin about the screen's x and y, rad/ms
      drag?: { id: number; x: number; y: number; t: number };
      raf: number;
      last: number;
      t0: number;
    };
    let live: Live | null = null;

    const paint = (f: Live) => (f.spin.style.transform = css(f.q));
    const tick = (now: number) => {
      const f = live;
      if (!f) return;
      const dt = Math.min(48, now - f.last);
      f.last = now;
      // Open to its pages, it holds still (CSS pins it), and when it shuts
      // it starts again from rest.
      if (f.open?.checked) {
        f.q = [1, 0, 0, 0];
        f.v = [0, 0];
        f.t0 = now;
      }
      if (!f.drag) {
        const k = 1 - Math.exp(-dt / SETTLE);
        f.v[0] -= f.v[0] * k;
        f.v[1] += (DRIFT - f.v[1]) * k;
        f.q = mul(turn(f.v[0] * dt, f.v[1] * dt), f.q);
        paint(f);
      }
      const s = (now - f.t0) / 1000;
      f.bob.style.transform = `translate3d(0,${Math.sin(s * 1.1) * 1.6}%,0) rotateZ(${Math.sin(s * 0.7) * 2}deg) rotateX(${Math.sin(s * 0.5) * 4}deg)`;
      f.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      if (live) cancelAnimationFrame(live.raf);
      live = null;
    };
    const start = (pop: HTMLElement) => {
      stop();
      const spin = pop.querySelector<HTMLElement>(".read-spin");
      const bob = pop.querySelector<HTMLElement>(".read-bob");
      if (!spin || !bob) return;
      shut(pop);
      // Each opening starts fresh: the "Drag to spin" hint shows again.
      pop.querySelector(".read-stage")?.classList.remove("is-spun");
      for (const el of [spin, bob]) {
        el.getAnimations().forEach((a) => a.cancel());
        el.style.transform = "";
      }
      const now = performance.now();
      live = { pop, spin, bob, open: pop.querySelector(".read-open"), q: [1, 0, 0, 0], v: [0, 0], raf: 0, last: now, t0: now };
      if (!still.matches) live.raf = requestAnimationFrame(tick);
    };

    const stageOf = (e: Event) => {
      const t = e.target as Element;
      return live && !live.open?.checked && t.closest?.(".read-stage") && live.pop.contains(t) ? live : null;
    };
    const onDown = (e: PointerEvent) => {
      const f = stageOf(e);
      if (!f || e.button) return;
      e.preventDefault();
      (e.target as Element).setPointerCapture?.(e.pointerId);
      f.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
      f.v = [0, 0];
      spun(f);
    };
    const onMove = (e: PointerEvent) => {
      const f = live;
      const d = f?.drag;
      if (!f || !d || d.id !== e.pointerId) return;
      // Drag right turns the front to the right (about +y), drag down turns
      // it down (about -x).
      const x = -(e.clientY - d.y) * DRAG;
      const y = (e.clientX - d.x) * DRAG;
      const dt = Math.max(8, e.timeStamp - d.t);
      f.q = mul(turn(x, y), f.q);
      f.v = [f.v[0] * 0.4 + (x / dt) * 0.6, f.v[1] * 0.4 + (y / dt) * 0.6];
      d.x = e.clientX;
      d.y = e.clientY;
      d.t = e.timeStamp;
      paint(f);
    };
    const spun = (f: Live) => {
      const s = f.pop.querySelector<HTMLElement>(".read-stage")!;
      s.classList.add("is-spun");
      if (document.activeElement !== s) s.focus({ preventScroll: true });
    };
    const onUp = (e: PointerEvent) => {
      const f = live;
      if (!f?.drag || f.drag.id !== e.pointerId) return;
      // A pause before letting go is a stop, not a throw.
      const held = e.timeStamp - f.drag.t > 80;
      f.drag = undefined;
      const m = Math.hypot(...f.v);
      if (still.matches || held) f.v = [0, 0];
      else if (m > MAX) f.v = [(f.v[0] / m) * MAX, (f.v[1] / m) * MAX];
    };
    const KEYS: Record<string, [number, number]> = {
      ArrowLeft: [0, -STEP],
      ArrowRight: [0, STEP],
      ArrowUp: [STEP, 0],
      ArrowDown: [-STEP, 0],
    };
    const onKey = (e: KeyboardEvent) => {
      const f = stageOf(e);
      const k = KEYS[e.key];
      if (!f || !k) return;
      e.preventDefault();
      f.q = mul(turn(k[0], k[1]), f.q);
      spun(f);
      paint(f);
    };

    // ---- The glide. -----------------------------------------------------
    const glide = (pop: HTMLElement, b: Box, back: boolean) => {
      const float = pop.querySelector<HTMLElement>(".read-float")!;
      const bg = pop.querySelector<HTMLElement>(".read-bg")!;
      const face = pop.querySelector(".read .library-cover")!;
      const fades = pop.querySelectorAll<HTMLElement>(".read-space, .read-text, .read-hint");
      [float, bg, ...fades].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
      const f = face.getBoundingClientRect();
      const r = bg.getBoundingClientRect();
      if (!f.width || !r.width) return;
      const dur = back ? BACK : FLY;
      // Written as the way out; the way back plays the same frames in
      // reverse, mirrored in time, landing on an ease-out.
      const play = (el: HTMLElement, frames: Keyframe[], delay: number, d: number) => {
        if (back)
          frames = frames
            .map((k) => (k.offset == null ? k : { ...k, offset: 1 - (k.offset as number) }))
            .reverse();
        return el.animate(frames, {
          duration: d,
          delay: back ? dur - delay - d : delay,
          easing: back ? LAND : EASE,
          fill: back ? "forwards" : "backwards",
        });
      };
      const k = b.h / f.height;
      const fly = play(
        float,
        [
          {
            transform: `translate(${b.x + b.w / 2 - f.left - f.width / 2}px,${b.y + b.h / 2 - f.top - f.height / 2}px) scale3d(${k},${k},.2)`,
          },
          { transform: "none" },
        ],
        0,
        dur
      );
      play(
        bg,
        [
          {
            transform: `translate(${b.x - r.left}px,${b.y - r.top}px) scale(${b.w / r.width},${b.h / r.height})`,
            opacity: 0,
          },
          { opacity: 1, offset: 0.35 },
          { transform: "none", opacity: 1 },
        ],
        60,
        dur - 60
      );
      fades.forEach((el) => play(el, [{ opacity: 0 }, { opacity: 1 }], dur * 0.5, dur * 0.5));
      return fly;
    };

    const cancelAll = (pop: HTMLElement) =>
      pop.querySelectorAll("*").forEach((el) => el.getAnimations().forEach((x) => x.cancel()));
    // Shut the book to its cover, on the first page.
    const shut = (pop: HTMLElement) =>
      pop.querySelectorAll("input").forEach((i) => (i.checked = i.defaultChecked));

    // Per popover: the flight back and its poll, so a reopen mid-close can
    // call them off.
    const closing = new Map<HTMLElement, { a: Animation; r?: number }>();
    const callOff = (pop: HTMLElement) => {
      const c = closing.get(pop);
      if (!c) return;
      cancelAll(pop);
      cancelAnimationFrame(c.r ?? 0);
      pop.style.visibility = "";
      closing.delete(pop);
    };

    const open = (slug: string, source: Element) => {
      const card = cardOf(slug);
      const pop = document.getElementById(`book-${slug}`);
      if (!card || !pop || pop.matches(":popover-open")) return;
      const b = coverBox(card);
      callOff(pop);
      card.dataset.open = "";
      if (b && !still.matches) pop.classList.add("is-flying");
      try {
        (pop.showPopover as (o?: { source?: Element }) => void)({ source });
      } catch {
        // data-open holds the page lock, so a failed open must not keep it.
        delete card.dataset.open;
        pop.classList.remove("is-flying");
        stop();
        return;
      }
      if (!still.matches && b) glide(pop, b, false);
    };

    const onClick = (e: MouseEvent) => {
      const t = e.target as Element;
      const btn = t.closest?.<HTMLElement>(".card-open");
      if (btn) {
        e.preventDefault();
        return open(btn.dataset.book!, btn);
      }
      // A click on the book already out of the pile opens it. The label's
      // click lands before its radio changes, so checked is the old state.
      const label = t.closest?.("label.stack-book");
      const radio = label?.previousElementSibling as HTMLInputElement | null;
      if (radio?.checked) {
        e.preventDefault();
        const slug = radio.id.slice(5);
        open(slug, cardOf(slug)?.querySelector(".card-open") ?? radio);
      }
    };

    const onToggle = (e: Event) => {
      const pop = e.target as HTMLElement;
      if (!pop.classList?.contains("book-open")) return;
      if ((e as ToggleEvent).newState === "open") return start(pop);
      const f = live?.pop === pop ? live : null;
      if (f) stop();
      // An open book shuts at once, so the flight home is measured from, and
      // lands as, the closed cover.
      if (pop.querySelector(".read-open:checked")) {
        shut(pop);
        cancelAll(pop);
      }
      const card = cardOf(pop.id.slice(5));
      if (!card?.hasAttribute("data-open")) return;
      const done = () => {
        delete card.dataset.open;
        pop.classList.remove("is-flying");
      };
      const bail = () => {
        closing.delete(pop);
        pop.style.visibility = "";
        done();
      };
      try {
        const b = coverBox(card);
        if (still.matches || !b) return done();
        // The book turns back to face the card as it flies home. The flight
        // is measured with the book at rest, then played from its pose.
        const pose = f ? [f.spin, f.bob].map((el) => [el, el.style.transform] as const) : [];
        pose.forEach(([el]) => (el.style.transform = ""));
        const a = glide(pop, b, true);
        pose.forEach(([el, t]) =>
          el.animate([{ transform: t || "none" }, { transform: "none" }], {
            duration: BACK,
            easing: LAND,
          })
        );
        if (!a) return bail();
        const c: { a: Animation; r?: number } = { a };
        closing.set(pop, c);
        // Where the popover cannot be held up while it closes, it is gone
        // already: no flight to watch, so land now.
        c.r = requestAnimationFrame(() => {
          if (getComputedStyle(pop).display === "none") {
            cancelAll(pop);
            bail();
          }
        });
        // Landed: the card's cover takes over at once, so the copy goes too,
        // though the popover's display runs a little past the flight.
        const drop = () => {
          if (pop.matches(":popover-open")) return;
          if (getComputedStyle(pop).display !== "none")
            return void (c.r = requestAnimationFrame(drop));
          closing.delete(pop);
          cancelAll(pop);
          pop.style.visibility = "";
        };
        a.onfinish = () => {
          try {
            pop.style.visibility = "hidden";
            done();
            drop();
          } catch {
            bail();
          }
        };
      } catch {
        bail();
      }
    };

    // On a phone the card sits under the pile, so a tap on a book near the
    // top would show its card off screen. Scroll just far enough to show it.
    const phone = matchMedia("(max-width: 47.99rem)");
    const onPick = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (!phone.matches || !t.classList?.contains("stack-radio")) return;
      const card = cardOf(t.id.slice(5));
      if (!card) return;
      requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const over = r.bottom + 16 - innerHeight;
        if (over > 0 && r.top - over > 0)
          scrollBy({ top: over, behavior: still.matches ? "auto" : "smooth" });
      });
    };

    // A book still flying back: the page is overflow hidden, but Lenis
    // scrolls it by script, so the wheel must not reach Lenis (on window).
    const onWheel = (e: WheelEvent) => {
      if (
        document.querySelector(".stack-card[data-open]") &&
        !(e.target as Element).closest?.(".book-open:popover-open")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const events: [string, EventListener, AddEventListenerOptions?][] = [
      ["click", onClick as EventListener],
      ["change", onPick],
      ["beforetoggle", onToggle, { capture: true }],
      ["pointerdown", onDown as EventListener],
      ["pointermove", onMove as EventListener],
      ["pointerup", onUp as EventListener],
      ["pointercancel", onUp as EventListener],
      ["keydown", onKey as EventListener],
      ["wheel", onWheel as EventListener, { passive: false }],
    ];
    events.forEach(([n, h, o]) => document.addEventListener(n, h, o));
    return () => {
      stop();
      closing.forEach((_, pop) => callOff(pop));
      events.forEach(([n, h, o]) => document.removeEventListener(n, h, o));
    };
  }, []);
  return null;
}
