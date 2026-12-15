import { Book3D } from "@/components/book";
import { BookFlight } from "@/components/book-flight";
import { DotTitle } from "@/components/dot-title";
import { OpenBookScroll } from "@/components/open-book-scroll";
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

/** Each book sits a little off true on the pile: x offset (px), turn (deg). */
const JITTER = [
  [-6, -2.2], [9, 1.6], [-3, 0.8], [7, -1.4], [-10, 2.4], [4, -0.6], [-5, 1.2],
  [11, -2], [-8, 0.4], [3, 1.8], [-4, -1.2], [8, 0.9], [-7, -0.5],
];

/**
 * Picking a book is a radio, so it works with no script: the checked radio
 * slides its book out of the pile and shows its card. One rule per book,
 * written here so adding a book to lib/library.ts needs nothing in CSS.
 */
const pickRules = LIBRARY.map(
  (b) =>
    `.stack-wrap:has(#pick-${b.slug}:checked) .stack-card[data-book="${b.slug}"]{visibility:visible;opacity:1;translate:0}`
).join("");

/**
 * The Library, added 2026-09-19 at Kai's call: the books he recommends,
 * straight after the three words, on the page the scroll has turned white.
 * Since 2026-12-16 (Kai: "I like the stack idea but we still need to render
 * the books in 3d view") they lie flat in ONE PILE of CSS 3D books, spine to
 * the reader with the title reading left to right, each as thick as its page
 * count. Picking a book (a radio, no script) slides it out of the pile toward
 * the reader, showing its cover, and its card beside the pile (under it on a
 * phone) gives the page count, title, author, year and its first key idea.
 * "Open the book" opens it in place with its summary on the pages; with
 * script the open book flies out of the card's cover and back (BookFlight),
 * and a second click on the book already out opens it too.
 */
export function Library() {
  const total = LIBRARY.reduce((n, b) => n + b.pages, 0);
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
      <style>{pickRules}</style>
      <div className="stack-wrap mt-[clamp(40px,7vh,88px)]">
        <div className="stack-stage">
          <div className="stack" role="radiogroup" aria-label="Pick a book">
            {LIBRARY.map((book, i) => {
              const { width, height } = coverSize(book.slug);
              const [jx, jr] = JITTER[i % JITTER.length];
              return (
                <div
                  key={book.slug}
                  className="stack-item"
                  style={
                    {
                      "--pages": book.pages,
                      "--aspect": width / height,
                      "--spine": book.spine,
                      "--spine-ink": book.spineInk,
                      "--jx": `${jx}px`,
                      "--jr": `${jr}deg`,
                      "--i": i,
                    } as React.CSSProperties
                  }
                >
                  <input
                    type="radio"
                    name="library-pick"
                    id={`pick-${book.slug}`}
                    className="stack-radio"
                    aria-label={`${book.title} by ${book.author}`}
                  />
                  <label htmlFor={`pick-${book.slug}`} className="stack-book">
                    <span className="stack-lift">
                      <Book3D book={book} />
                    </span>
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        <div className="stack-side" aria-live="polite">
          <p className="stack-count">
            <span className="stack-count-n">{LIBRARY.length}</span>
            <span className="type-ledger">
              books · {total.toLocaleString("en-AU")} pages
            </span>
          </p>
          <p className="stack-hint type-label">
            <span className="hint-pointer">
              Click a book to pull it out of the pile.
            </span>
            <span className="hint-touch">
              Tap a book to pull it out of the pile.
            </span>
          </p>
          {LIBRARY.map((book) => {
            const { width, height } = coverSize(book.slug);
            const idea = book.ideas[0];
            return (
              <article
                key={book.slug}
                className="stack-card"
                data-book={book.slug}
                style={{ "--aspect": width / height } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/library/${book.slug}.avif`}
                  alt=""
                  width={width}
                  height={height}
                  loading="lazy"
                  decoding="async"
                  className="card-cover"
                />
                <div className="card-head">
                  <p className="type-ledger">{book.pages} pages</p>
                  <h3 className="card-title">{book.title}</h3>
                  <p className="type-label">
                    {book.author} · {bookYear(book)}
                  </p>
                </div>
                {idea ? (
                  <div className="card-idea">
                    <p className="type-label">Key idea</p>
                    <p className="card-idea-title">{idea.title}</p>
                    <p className="card-idea-body">{idea.body}</p>
                  </div>
                ) : null}
                <button
                  type="button"
                  popoverTarget={`book-${book.slug}`}
                  className="card-open"
                  data-book={book.slug}
                >
                  Open the book
                </button>
              </article>
            );
          })}
        </div>
      </div>
      {LIBRARY.map((book) => (
        <OpenBook key={book.slug} book={book} />
      ))}
      <OpenBookScroll />
      <BookFlight />
    </section>
  );
}
