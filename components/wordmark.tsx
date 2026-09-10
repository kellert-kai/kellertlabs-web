import { WordmarkMount } from "@/components/wordmark-mount";
import { SHELL, SITE_NAME } from "@/lib/site";
import { WORDMARK } from "@/lib/wordmark";

/**
 * The closing wordmark.
 *
 * The page opens with the name set in type and closes with the same name built
 * out of a grid of cells. It is the last thing on the page and the only
 * decoration on it, which is the budget doctrine allows: it rests solid and
 * silent, a pointer crossing it scatters the cells it passes and they spring
 * back behind it, and there is nothing at all under reduced motion or on a
 * device with no pointer.
 *
 * The text below is the real content. It is what a screen reader announces,
 * what a reader with no JavaScript sees, and what search engines index; the
 * canvas is aria-hidden and sits over it once it has painted. Doing it the
 * other way round, canvas first with the text as a fallback, would put the
 * studio's own name behind a JavaScript boundary.
 */
export function Wordmark() {
  return (
    <section className={`section-step-rest ${SHELL}`} aria-label={SITE_NAME}>
      <div className="wordmark" data-word={WORDMARK.word}>
        <p className="wordmark-text type-display-1 text-chalk">{WORDMARK.word}</p>
        <WordmarkMount />
      </div>
    </section>
  );
}
