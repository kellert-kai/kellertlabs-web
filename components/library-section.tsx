import { Book3D } from "@/components/book";
import { BookFlight } from "@/components/book-flight";
import { DotTitle } from "@/components/dot-title";
import { OpenBookScroll } from "@/components/open-book-scroll";
import { ShelfDrift } from "@/components/shelf-drift";
import { LIBRARY, bookYear, coverSize, type Book } from "@/lib/library";
import { SHELL } from "@/lib/site";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The pages that flick over as the book opens: more for a thicker book (8
 * for The Art of War, 23 for The Snowball), starting close together and
 * spreading out so the flick slows as it settles. --d is each page's start
 * after the flick begins, --t its turn. The flick takes SPAN whatever the
 * count, and the text comes clear at its end (--flick-span in globals.css).
 */
const START = 680; // the last page's start
const TURN = [420, 480]; // the first page's turn, the last's
const SPAN = START + TURN[1];

function leaves(pages: number) {
  const n = Math.max(8, Math.min(24, Math.round(6 + pages / 48)));
  return Array.from({ length: n }, (_, i) => {
    const x = i / (n - 1);
    return {
      "--i": i,
      "--d": `${Math.round(START * x ** 1.4)}ms`,
      "--t": `${Math.round(TURN[0] + (TURN[1] - TURN[0]) * x * x)}ms`,
    } as React.CSSProperties;
  });
}

/**
 * The book opened in place. A native popover, so opening, Esc, a click
 * outside and the close button all work with no script. The cover is one
 * element with two faces: the front is the cover image, the back is the LEFT
 * PAGE, paper pasted inside the board carrying the title and the summary. The
 * key ideas are on the right page. The book arrives spine first, turns to face
 * the reader, and the cover swings open with its pages flicking over after it,
 * blurred, and both pages come clear together as the last one lands
 * (.book-open in globals.css).
 */
function OpenBook({ book }: { book: Book }) {
  const id = `book-${book.slug}`;
  const { width, height } = coverSize(book.slug);
  const [lede, ...rest] = book.summary;
  const flick = leaves(book.pages);
  return (
    <div
      id={id}
      popover="auto"
      role="dialog"
      aria-labelledby={`${id}-title`}
      className="book-open"
      data-lenis-prevent
    >
      <button
        type="button"
        popoverTarget={id}
        popoverTargetAction="hide"
        className="book-scrim"
        tabIndex={-1}
        aria-hidden="true"
      />
      <button
        type="button"
        popoverTarget={id}
        popoverTargetAction="hide"
        className="book-close"
        autoFocus
        aria-label={`Close ${book.title}`}
      >
        <span aria-hidden="true" />
      </button>

      <div className="spread-fly">
      <div
        className="spread"
        style={
          {
            "--n": flick.length,
            "--flick-span": `${SPAN}ms`,
          } as React.CSSProperties
        }
      >
        <div className="spread-turn">
        <div className="spread-board" aria-hidden="true" />

        {/* The cover comes first in the DOM so the left page, which lives on
            its back face, takes the tab straight after the close button.
            Depth is set by each plane's own translateZ, not by this order. */}
        <div className="cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/library/${book.slug}.avif`}
            alt=""
            width={width}
            height={height}
            loading="lazy"
            decoding="async"
            className="cover-front"
          />
          {/* The inside of the front cover: the left page, pasted inside the
              board, carrying the title and the whole summary. */}
          <div className="cover-back">
            {/* Both pages are tab stops: Chrome focuses bare scrollers,
                Safari does not, and each can be longer than its page. */}
            <div className="page page-left" tabIndex={0}>
              <h3 id={`${id}-title`} className="page-title">
                {book.title}
              </h3>
              <p className="page-author">{book.author}</p>
              <p className="page-index">
                {bookYear(book)} · {book.pages} pages
              </p>
              <p className="page-lede">{lede}</p>
              {rest.map((p) => (
                <p key={p.slice(0, 24)} className="page-body">
                  {p}
                </p>
              ))}
            </div>
            <div className="page-veil veil-left" aria-hidden="true" />
          </div>
        </div>

        <div className="page page-right" tabIndex={0}>
          <p className="page-label">Key ideas</p>
          <ol className="page-ideas">
            {book.ideas.map((idea, n) => (
              <li key={idea.title}>
                <p className="page-index">{pad(n + 1)}</p>
                <p className="page-idea">{idea.title}</p>
                <p className="page-body">{idea.body}</p>
              </li>
            ))}
          </ol>
        </div>

        <div className="page-veil veil-right" aria-hidden="true" />
        {flick.map((style, i) => (
          <div
            key={i}
            className={i === flick.length - 1 ? "leaf leaf-last" : "leaf"}
            style={style}
            aria-hidden="true"
          />
        ))}
        </div>
      </div>
      </div>
    </div>
  );
}

/**
 * The Library, added 2026-09-19 at Kai's call: the books he recommends,
 * straight after the three words, on the page the scroll has turned white.
 * A shelf of CSS 3D books in real colour, spine out and as thick as each
 * book's page count. The one under the pointer turns to show its cover; a
 * click opens it in place with its summary on the pages. Without script the
 * open book is a plain popover; with it, the book flies out of its spot and
 * back (BookFlight), and the narrow shelf drifts (ShelfDrift).
 */
export function Library() {
  return (
    <section
      id="library"
      className={`section-step ${SHELL}`}
      aria-labelledby="library-title"
    >
      {/* No ledger rule here since 2026-12-11 (Kai): the heading stands alone,
          flush left on the shell's edge like the rest of the page. The
          "13 books I recommend." line under it went on 2026-12-13 (Kai). */}
      <DotTitle name="library" id="library-title" label="The Library" />
      <div className="shelf-wrap mt-[clamp(48px,8vh,96px)]">
        <div
          className="shelf-scroller"
          data-lenis-prevent-horizontal
        >
          <ol className="shelf">
            {LIBRARY.map((book) => {
              const { width, height } = coverSize(book.slug);
              return (
                <li
                  key={book.slug}
                  className="shelf-item"
                  style={
                    {
                      "--pages": book.pages,
                      "--aspect": width / height,
                      "--spine": book.spine,
                      "--spine-ink": book.spineInk,
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    popoverTarget={`book-${book.slug}`}
                    className="shelf-book"
                    aria-label={`${book.title} by ${book.author}`}
                  >
                    <span className="shelf-slot">
                      <span className="shelf-tilt">
                        <Book3D book={book} />
                      </span>
                    </span>
                    <span className="shelf-caption" aria-hidden="true">
                      <span className="type-ledger block">
                        {book.pages} pages
                      </span>
                      <span className="type-title text-chalk mt-2 block">{book.title}</span>
                      <span className="type-label mt-1 block">{book.author}</span>
                    </span>
                  </button>
                  <OpenBook book={book} />
                </li>
              );
            })}
          </ol>
        </div>
        <p className="shelf-hint type-label" aria-hidden="true">
          <span className="hint-pointer">
            Point at a spine to see the cover. Click to open it.
          </span>
          <span className="hint-touch">
            Tap a book to open it. Swipe the shelf for more.
          </span>
        </p>
      </div>
      <ShelfDrift />
      <OpenBookScroll />
      <BookFlight />
    </section>
  );
}
