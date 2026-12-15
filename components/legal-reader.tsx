"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/*
 * BIG AND STEADY (Kai, 2026-12-15): the reading aids on a legal document.
 *
 *   LegalTextSize  three buttons that set the body text to 17, 20 or 23px.
 *                  The choice is kept on this device, for every document.
 *   LegalDock      a bar along the bottom of a phone screen with Previous
 *                  and Next section buttons and "3 of 12" between them.
 *   LegalContents  the contents list, which marks the section being read.
 *
 * The first two render nothing until the page has woken: without script the document
 * reads at the default 20px with its contents list, which is the whole text.
 * They act on the article marked .legal-doc in components/legal.tsx and its
 * <section id> children. Styles are in globals.css (THE LEGAL READER).
 */

const SIZES = [17, 20, 23] as const;
const DEFAULT_SIZE = 20;
const KEY = "kl-legal-size";

/* ---------- a tiny store for the size, so every reader agrees ---------- */

const listeners = new Set<() => void>();

function readSize(): number {
  try {
    const n = Number(window.localStorage.getItem(KEY));
    return (SIZES as readonly number[]).includes(n) ? n : DEFAULT_SIZE;
  } catch {
    return DEFAULT_SIZE;
  }
}

function writeSize(n: number) {
  try {
    window.localStorage.setItem(KEY, String(n));
  } catch {
    // Private mode: the size still applies for this page.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

const noop = () => () => {};
const awake = () => true;
const asleep = () => false;

function useAwake() {
  return useSyncExternalStore(noop, awake, asleep);
}

export function LegalTextSize() {
  const isAwake = useAwake();
  const size = useSyncExternalStore(subscribe, readSize, () => DEFAULT_SIZE);

  // Only the CSS variable on the article changes; no state is set here.
  useEffect(() => {
    document.querySelector<HTMLElement>(".legal-doc")?.style.setProperty("--legal-size", `${size}px`);
  }, [size]);

  if (!isAwake) return null;
  const labels = ["Smaller text", "Normal text", "Larger text"];
  return (
    <div className="legal-size" role="group" aria-label="Text size">
      {SIZES.map((n, i) => (
        <button
          key={n}
          type="button"
          aria-label={labels[i]}
          aria-pressed={size === n}
          onClick={() => writeSize(n)}
          style={{ fontSize: `${12 + i * 3}px` }}
        >
          A
        </button>
      ))}
    </div>
  );
}

/* ---------- previous and next section ---------- */

function sectionsOf(): HTMLElement[] {
  const doc = document.querySelector<HTMLElement>(".legal-doc");
  return doc ? Array.from(doc.querySelectorAll<HTMLElement>("section[id]")) : [];
}

/** The section whose top has passed 35% of the screen, or -1 before the first. */
function currentIndex(secs: HTMLElement[]): number {
  const line = window.innerHeight * 0.35;
  let at = -1;
  secs.forEach((s, i) => {
    if (s.getBoundingClientRect().top <= line) at = i;
  });
  return at;
}

/** Which section is being read, kept up to date while the page scrolls. */
function useCurrentSection(): number {
  const [at, setAt] = useState(-1);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setAt(currentIndex(sectionsOf()));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return at;
}

/* ---------- the contents list ----------
 * Rail and column (Kai, 2026-12-16). The same list on every screen: a plain
 * list of big rows on a phone, and on a laptop the sticky rail on the left,
 * where a black line marks the section being read. Rendered on the server
 * too, so the links work without script; only the marker needs it. */

export function LegalContents({ items }: { items: { id: string; heading: string }[] }) {
  const at = useCurrentSection();
  return (
    <ol className="mt-4 flex list-none flex-col gap-2">
      {items.map((s, idx) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            aria-current={idx === at ? "location" : undefined}
            className="group flex gap-4 text-chalk-2 transition-colors duration-200 hover:text-chalk"
          >
            <span className="type-ledger shrink-0 text-chalk-3">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <span className="underline-offset-[0.22em] group-hover:underline">{s.heading}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

export function LegalDock({ count }: { count: number }) {
  const isAwake = useAwake();
  const at = useCurrentSection();

  if (!isAwake || count < 2) return null;

  const go = (i: number) => {
    const secs = sectionsOf();
    const target = secs[Math.max(0, Math.min(secs.length - 1, i))];
    if (!target) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  };

  return (
    <nav className="legal-dock lg:hidden" aria-label="Sections">
      <button type="button" onClick={() => go(at - 1)} disabled={at <= 0}>
        <span aria-hidden>←</span> Previous
      </button>
      <span className="legal-dock-pos">
        {at < 0 ? `${count} sections` : `${at + 1} of ${count}`}
      </span>
      <button type="button" onClick={() => go(at + 1)} disabled={at >= count - 1}>
        Next <span aria-hidden>→</span>
      </button>
    </nav>
  );
}
