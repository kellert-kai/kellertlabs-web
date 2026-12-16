import { Book3D, type Leaf } from "@/components/book";
import { BookFlight } from "@/components/book-flight";
import { DotTitle } from "@/components/dot-title";
import { LIBRARY, bookYear, coverSize, type Book } from "@/lib/library";
import { SHELL } from "@/lib/site";

const pad = (n: number) => String(n).padStart(2, "0");

const LeafNumber = ({ n }: { n: number }) => (
  <>
    <p className="leaf-num">{pad(n)}</p>
    <p className="leaf-kicker">Key idea</p>
  </>
);

/**
 * The book opened, since 2026-12-16 (Kai picked "Glide to card, but make the
 * book 3d and the user can spin it around, like it's in space"). A native
 * popover, so opening, Esc, a click outside and the close button all work
 * with no script. Inside is one reading card that fits the screen: on the
 * left (on top on a phone) a dark panel where the book floats as a whole CSS
 * 3D book, and beside it the title, the summary and the key ideas, which
 * scroll. With script the book glides out of the card's cover into the panel
 * while the card grows from that cover, then drifts and turns slowly as if
 * weightless, and a drag or a swipe spins it any way with momentum
 * (BookFlight). The arrow keys turn it too.
 */
function OpenBook({ book }: { book: Book }) {
  const id = `book-${book.slug}`;
  const { width, height } = coverSize(book.slug);
  const [lede, ...rest] = book.summary;
  // The book's own pages: the summary's opening, then each key idea. Each
  // leaf's back carries the next idea's number, so an open spread reads
  // number on the left, idea on the right.
  const leaves: Leaf[] = [
    {
      front: (
        <>
          <p className="leaf-kicker">Summary</p>
          <p className="leaf-text">{lede}</p>
        </>
      ),
      back: <LeafNumber n={1} />,
    },
    ...book.ideas.map((idea, n) => ({
      front: (
        <>
          <p className="leaf-kicker">Key idea {pad(n + 1)}</p>
          <p className="leaf-title">{idea.title}</p>
          <p className="leaf-text">{idea.body}</p>
        </>
      ),
      back: n + 1 < book.ideas.length ? <LeafNumber n={n + 2} /> : undefined,
    })),
  ];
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

      <div
        className="read"
        style={
          {
            "--pages": book.pages,
            "--aspect": width / height,
            "--spine": book.spine,
            "--spine-ink": book.spineInk,
          } as React.CSSProperties
        }
      >
        <div className="read-bg" aria-hidden="true" />
        <div className="read-panel">
          <div
            className="read-stage"
            tabIndex={0}
            role="img"
            aria-label={`${book.title}, as a 3D book. Drag it, or use the arrow keys, to turn it.`}
          >
            <div className="read-space" aria-hidden="true" />
            <div className="read-float">
              <div className="read-bob">
                <div className="read-spin">
                  <div className="read-pose">
                    <Book3D
                      book={book}
                      decoding="sync"
                      inside={
                        <>
                          <p className="leaf-kicker">{bookYear(book)}</p>
                          <p className="leaf-name">{book.title}</p>
                          <p className="leaf-by">{book.author}</p>
                        </>
                      }
                      leaves={leaves}
                    />
                  </div>
                </div>
              </div>
            </div>
            <p className="read-hint" aria-hidden="true">
              <span className="hint-pointer">Drag to spin</span>
              <span className="hint-touch">Swipe to spin</span>
            </p>
          </div>

          {/* Open to read, with no script: a checkbox opens the cover and a
              radio per page turns the leaves (globals.css, OPEN TO READ). */}
          <input
            type="checkbox"
            id={`open-${book.slug}`}
            className="read-open"
            aria-label={`Open ${book.title} to its pages`}
          />
          <label htmlFor={`open-${book.slug}`} className="read-btn read-open-btn" aria-hidden="true">
            Read the pages
          </label>
          <label htmlFor={`open-${book.slug}`} className="read-btn read-shut-btn" aria-hidden="true">
            Close the book
          </label>
          <div className="read-pager" role="group" aria-label="Pages">
            {leaves.map((_, k) => (
              <input
                key={k}
                type="radio"
                name={`pg-${book.slug}`}
                id={`pg-${book.slug}-${k}`}
                className="pg-input"
                data-k={k}
                defaultChecked={k === 0}
                aria-label={`Page ${k + 1} of ${leaves.length}`}
              />
            ))}
            {leaves.map((_, k) =>
              k > 0 ? (
                <label key={`b${k}`} htmlFor={`pg-${book.slug}-${k - 1}`} className="read-btn pg-back" data-at={k} aria-hidden="true">
                  Back
                </label>
              ) : (
                <span key="b0" className="read-btn pg-back is-off" data-at={0} aria-hidden="true">
                  Back
                </span>
              )
            )}
            {leaves.map((_, k) => (
              <span key={`n${k}`} className="pg-count" data-at={k} aria-hidden="true">
                {k + 1} of {leaves.length}
              </span>
            ))}
            {leaves.map((_, k) =>
              k < leaves.length - 1 ? (
                <label key={`f${k}`} htmlFor={`pg-${book.slug}-${k + 1}`} className="read-btn pg-next" data-at={k} aria-hidden="true">
                  Next
                </label>
              ) : (
                <span key={`f${k}`} className="read-btn pg-next is-off" data-at={k} aria-hidden="true">
                  Next
                </span>
              )
            )}
          </div>
        </div>

        <div
          className="read-text"
          tabIndex={0}
          role="region"
          aria-labelledby={`${id}-title`}
        >
          <p className="page-index">
            {bookYear(book)} · {book.pages} pages
          </p>
          <h3 id={`${id}-title`} className="page-title">
            {book.title}
          </h3>
          <p className="page-author">{book.author}</p>
          <p className="page-lede">{lede}</p>
          {rest.map((p) => (
            <p key={p.slice(0, 24)} className="page-body">
              {p}
            </p>
          ))}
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
      </div>
    </div>
  );
}

/** Each book sits a little off true on the pile: x offset (px), turn (deg). */
const JITTER = [
  [-5, -1.4], [7, 1], [-3, 0.5], [6, -0.9], [-8, 1.5], [3, -0.4], [-4, 0.8],
  [9, -1.2], [-6, 0.3], [2, 1.1], [-3, -0.8], [6, 0.6], [-5, -0.3],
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
 * "Open the book" opens it on a reading card where it floats in 3D and can
 * be spun (OpenBook); with script it glides out of the card's cover and back
 * (BookFlight), and a second click on the book already out opens it too.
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
      <style>{pickRules}</style>
      {/* The title sits inside the frosted plate since 2026-12-17 (Kai:
          "Move the word The Library into the frosted glass panel"). */}
      <div className="stack-wrap frost-panel">
        <DotTitle name="library" id="library-title" label="The Library" className="panel-title" bare />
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

        <div className="stack-side">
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
      <BookFlight />
    </section>
  );
}
