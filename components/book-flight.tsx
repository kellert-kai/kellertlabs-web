"use client";

import { useEffect } from "react";

import { BOOK_FOLD } from "@/lib/site";

const FLY = 550;
const SETTLE = 700; // the cover closes and the spread recentres first
const TILT = 25; // deg at the cover's edge

type Box = { x: number; y: number; w: number; h: number };

const aspectOf = (li: HTMLElement) =>
  +li.style.getPropertyValue("--aspect") || 0.66;

/** The shelf book's cover, where it is drawn, or where it will turn to. */
function shelfBox(li: HTMLElement): Box {
  const c = li.querySelector(".library-cover")!.getBoundingClientRect();
  const s = li.querySelector(".shelf-slot")!.getBoundingClientRect();
  const a = aspectOf(li);
  if (c.width > c.height * a * 0.9)
    return { x: c.left, y: c.top, w: c.width, h: c.height };
  // Spine on (a tap has no hover): a cover-sized box standing on the slot.
  const w = s.height * a;
  return { x: s.left + (s.width - w) / 2, y: s.top, w, h: s.height };
}

/**
 * Two things the shelf cannot do in CSS alone. The book under the mouse
 * tilts toward the pointer (--tilt-x, --tilt-y on its li; .shelf-tilt eases
 * them). And the open book flies out of its exact spot on the shelf and back
 * into it: .spread-fly is moved and scaled uniformly so the closed book sits
 * on the shelf book, then released, while the shelf book holds its pose
 * hidden (li[data-open]). Without script the popover still opens and closes
 * on its own (globals.css).
 */
export function BookFlight() {
  useEffect(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = matchMedia(BOOK_FOLD);

    const fly = (pop: HTMLElement, b: Box, a: number, back: boolean, rx = 0, ry = 0) => {
      const el = pop.querySelector<HTMLElement>(".spread-fly")!;
      el.getAnimations().forEach((x) => x.cancel());
      if (!el.offsetHeight) return;
      const s = el.firstElementChild as HTMLElement;
      const f = el.getBoundingClientRect();
      const W = s.offsetWidth;
      const H = s.offsetHeight;
      // The closed book is one half of the spread, centred on it at rest.
      const h = narrow.matches ? H / 2 : H;
      const cx = s.offsetLeft + W / 2;
      const cy = s.offsetTop + H / 2;
      const k = b.h / h;
      const shelf =
        `translate(${b.x + b.w / 2 - f.left - k * cx}px,${b.y + b.h / 2 - f.top - k * cy}px) scale(${k}) ` +
        `translate(${cx}px,${cy}px) rotateX(${rx}deg) rotateY(${ry}deg) translate(${-cx}px,${-cy}px)`;
      const frames: Keyframe[] = [{ transform: shelf }, { transform: "none" }];
      if (narrow.matches) {
        // Only the cover shows on the shelf; the rest of the wider closed
        // book is revealed on the way.
        const cw = h * a;
        const l = cx - cw / 2;
        frames[0].clipPath = `inset(${cy - h / 2}px ${el.offsetWidth - l - cw}px ${el.offsetHeight - cy - h / 2}px ${l}px)`;
        frames[1].clipPath = "inset(-10%)";
      }
      if (back) frames.reverse();
      return el.animate(frames, {
        duration: FLY,
        easing: back ? "cubic-bezier(0.22,1,0.36,1)" : "cubic-bezier(0.65,0,0.35,1)",
        fill: back ? "forwards" : "none",
      });
    };

    // Per popover: the pending close timer, the flight back and its poll,
    // so a reopen mid-close can call them off.
    const closing = new Map<HTMLElement, { t: number; a?: Animation; r?: number }>();
    const callOff = (pop: HTMLElement) => {
      const c = closing.get(pop);
      if (!c) return false;
      clearTimeout(c.t);
      c.a?.cancel();
      cancelAnimationFrame(c.r ?? 0);
      pop.style.visibility = "";
      closing.delete(pop);
      return !c.a; // true while the book had not yet left the middle
    };

    let cur: HTMLElement | null = null;
    let raf = 0;
    let px = 0;
    let py = 0;
    const flat = () => {
      cur?.style.removeProperty("--tilt-x");
      cur?.style.removeProperty("--tilt-y");
      cur = null;
    };
    const tilt = () => {
      raf = 0;
      if (!cur) return;
      const r = cur.querySelector(".shelf-slot")!.getBoundingClientRect();
      // Normalised over the grown cover (1.08 from its base).
      const half = r.height * 0.54;
      const n = (v: number) => Math.max(-1, Math.min(1, v));
      const nx = n((px - r.left - r.width / 2) / (half * aspectOf(cur)));
      const ny = n((py - r.bottom + half) / half);
      // The corner under the pointer goes away from the reader.
      cur.style.setProperty("--tilt-x", `${-ny * TILT}deg`);
      cur.style.setProperty("--tilt-y", `${nx * TILT}deg`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || still.matches) return;
      const li = (e.target as Element).closest?.(".shelf-book")?.parentElement;
      if (li !== cur) flat();
      if (!li || li.hasAttribute("data-open")) return;
      cur = li;
      px = e.clientX;
      py = e.clientY;
      raf ||= requestAnimationFrame(tilt);
    };
    const onOut = (e: PointerEvent) => {
      if (cur && !cur.contains(e.relatedTarget as Node | null)) flat();
    };

    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element).closest?.(".shelf-book");
      const li = btn?.parentElement;
      const pop = li?.querySelector<HTMLElement>(".book-open");
      if (!li || !pop || pop.matches(":popover-open")) return;
      e.preventDefault();
      const rx = parseFloat(li.style.getPropertyValue("--tilt-x")) || 0;
      const ry = parseFloat(li.style.getPropertyValue("--tilt-y")) || 0;
      if (li === cur) flat();
      // data-open lays the tilt flat at once, so this measures the cover
      // untilted, and the flight carries the tilt instead.
      li.dataset.open = "";
      const b = shelfBox(li);
      pop.classList.add("is-flying");
      // Reopened before the flight back: the book is still up, so it just
      // reopens where it is.
      const mid = callOff(pop);
      (pop.showPopover as (o?: { source?: Element }) => void)({ source: btn });
      if (!still.matches && !mid) fly(pop, b, aspectOf(li), false, rx, ry);
    };

    const onToggle = (e: Event) => {
      const pop = e.target as HTMLElement;
      const li = pop.parentElement;
      if ((e as ToggleEvent).newState !== "closed" || !li?.hasAttribute("data-open"))
        return;
      const done = () => {
        delete li.dataset.open;
        pop.classList.remove("is-flying");
      };
      if (still.matches) return done();
      // data-open holds the page lock, so a throw must never strand it.
      const bail = () => {
        closing.delete(pop);
        pop.style.visibility = "";
        done();
      };
      const c: { t: number; a?: Animation; r?: number } = {
        t: window.setTimeout(() => {
          try {
            if (pop.matches(":popover-open")) return;
            const a = fly(pop, shelfBox(li), aspectOf(li), true);
            if (!a) return bail();
            c.a = a;
            // Landed: the shelf book takes over at once, so the copy goes too,
            // though the popover's display runs a little past the flight.
            const drop = () => {
              if (pop.matches(":popover-open")) return;
              if (getComputedStyle(pop).display !== "none")
                return void (c.r = requestAnimationFrame(drop));
              closing.delete(pop);
              a.cancel();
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
        }, SETTLE),
      };
      closing.set(pop, c);
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerout", onOut);
    document.addEventListener("click", onClick);
    document.addEventListener("beforetoggle", onToggle, true);
    return () => {
      cancelAnimationFrame(raf);
      closing.forEach((_, pop) => callOff(pop));
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("click", onClick);
      document.removeEventListener("beforetoggle", onToggle, true);
    };
  }, []);
  return null;
}
