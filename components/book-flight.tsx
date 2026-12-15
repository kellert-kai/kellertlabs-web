"use client";

import { useEffect } from "react";

import { BOOK_FOLD } from "@/lib/site";

const FLY = 550;
const SETTLE = 700; // the cover closes and the spread recentres first

type Box = { x: number; y: number; w: number; h: number };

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

/**
 * What the pile cannot do in CSS alone. The open book flies out of the
 * picked book's cover on its card and back into it: .spread-fly is moved
 * and scaled uniformly so the closed book sits on the card's cover, then
 * released, while that cover is hidden (.stack-card[data-open]). A second
 * click on the book already out of the pile opens it too. Without script
 * "Open the book" still opens and closes the popover on its own.
 */
export function BookFlight() {
  useEffect(() => {
    if (!("popover" in HTMLElement.prototype)) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = matchMedia(BOOK_FOLD);

    const fly = (pop: HTMLElement, b: Box, a: number, back: boolean) => {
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
      const from =
        `translate(${b.x + b.w / 2 - f.left - k * cx}px,${b.y + b.h / 2 - f.top - k * cy}px) scale(${k})`;
      const frames: Keyframe[] = [{ transform: from }, { transform: "none" }];
      if (narrow.matches) {
        // Only the cover shows on the card; the rest of the wider closed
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
    const aspectOf = (card: HTMLElement) =>
      +card.style.getPropertyValue("--aspect") || 0.66;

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

    const open = (slug: string, source: Element) => {
      const card = cardOf(slug);
      const pop = document.getElementById(`book-${slug}`);
      if (!card || !pop || pop.matches(":popover-open")) return;
      const b = coverBox(card);
      card.dataset.open = "";
      pop.classList.add("is-flying");
      // Reopened before the flight back: the book is still up, so it just
      // reopens where it is.
      const mid = callOff(pop);
      try {
        (pop.showPopover as (o?: { source?: Element }) => void)({ source });
      } catch {
        // data-open holds the page lock, so a failed open must not keep it.
        delete card.dataset.open;
        pop.classList.remove("is-flying");
        return;
      }
      if (!still.matches && !mid && b) fly(pop, b, aspectOf(card), false);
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
      const card = cardOf(pop.id.slice(5));
      if ((e as ToggleEvent).newState !== "closed" || !card?.hasAttribute("data-open"))
        return;
      const done = () => {
        delete card.dataset.open;
        pop.classList.remove("is-flying");
      };
      const b = coverBox(card);
      if (still.matches || !b) return done();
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
            const box = coverBox(card);
            const a = box && fly(pop, box, aspectOf(card), true);
            if (!a) return bail();
            c.a = a;
            // Landed: the card's cover takes over at once, so the copy goes
            // too, though the popover's display runs a little past the flight.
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

    document.addEventListener("click", onClick);
    document.addEventListener("beforetoggle", onToggle, true);
    return () => {
      closing.forEach((_, pop) => callOff(pop));
      document.removeEventListener("click", onClick);
      document.removeEventListener("beforetoggle", onToggle, true);
    };
  }, []);
  return null;
}
