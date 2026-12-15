import { Library } from "@/components/library-section";
import { Products } from "@/components/products-section";
import { ScrollFade } from "@/components/scroll-fade";
import { ShapeFieldMount } from "@/components/shape-field-mount";
import { Wordmark } from "@/components/wordmark";
import { WordsMount } from "@/components/words-mount";
import { SHELL, WORDS } from "@/lib/site";

/**
 * The page. Three words built from pieces of the KL mark, one animation driven by the
 * reader's scroll, then the KELLERT wordmark and the footer on a page that
 * has gone white.
 *
 * As the reader scrolls, MOTIVATION comes apart: its pieces leave one by one and fade.
 * DISCIPLINE does the same. OBSESSION then expands until one square of its
 * middle S is larger than the screen, and the screen is white. The palette
 * follows underneath (lib/timeline.ts has the ranges), so when the stage
 * unpins the page is the colour the letter left it. Built 2026-09-09 at
 * Kai's call, on top of that morning's three-word page.
 *
 * The <main> is a tall scroll track; the stage inside it is sticky for one
 * viewport. components/scroll-fade.tsx turns the scroll position into one
 * number; components/words-canvas.tsx paints from it; nothing else moves.
 * Scrolling up reverses it exactly. Under reduced motion the track is one
 * viewport, the words rest as dots, and the page stays graphite.
 *
 * The h1 is real text, server-rendered at full opacity (it is the LCP), sized
 * by CSS to the width the cells will take so the swap does not move anything,
 * and hidden by visibility only once the canvas has painted.
 */
export default function HomePage() {
  return (
    <>
      <main id="main" className="fade-track">
        <div className="fade-stage">
          <div className="words">
            <div className={`w-full ${SHELL}`}>
              <h1 className="type-display-1 text-chalk">
                {WORDS.map((word) => (
                  <span key={word} className="block">
                    {word}
                  </span>
                ))}
              </h1>
            </div>
            <WordsMount />
          </div>
        </div>
        <ScrollFade />
      </main>
      {/* After the hero, so it paints over the hero's white fill (Kai's phone,
          2026-12-14: the white screen was blank), and before the sections,
          which sit above it at z-index 1. */}
      <ShapeFieldMount />
      <div className="thread-zone">
        <Products />
        <Library />
        <Wordmark />
      </div>
    </>
  );
}
