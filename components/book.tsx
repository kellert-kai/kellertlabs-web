import type { ReactNode } from "react";
import { coverSize, type Book } from "@/lib/library";

/** One leaf of an open book: what its front and its back show. */
export type Leaf = { front: ReactNode; back?: ReactNode };

/**
 * One CSS 3D book: the cover image is the front face, with a spine carrying
 * the title, a page block, a back board and a top and bottom built in
 * globals.css (.book-3d).
 * Its thickness comes from --t, which the pile and the reading card set from
 * `pages`. No script. The reading card decodes its cover in sync so it is
 * never blank as it lands, and only it passes `leaves`: the cover's inside
 * and a few real leaves, so the book can open to its pages (2026-12-16, Kai
 * picked "Open to read"). The pile's books stay closed and carry none.
 */
export function Book3D({
  book,
  decoding = "async",
  inside,
  leaves,
}: {
  book: Book;
  decoding?: "async" | "sync";
  inside?: ReactNode;
  leaves?: Leaf[];
}) {
  const { width, height } = coverSize(book.slug);
  return (
    <div className="book-3d">
      {/* next/image is unused site-wide on purpose: a static site on Hobby,
          where the committed bytes are the served bytes. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/library/${book.slug}.avif`}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        decoding={decoding}
        className="library-cover"
      />
      <span className="book-hinge" aria-hidden="true" />
      <span className="book-end book-top" aria-hidden="true" />
      <span className="book-end book-bottom" aria-hidden="true" />
      <span className="book-spine" aria-hidden="true">
        <span className="book-spine-text">
          {book.title}
          <small>{book.author}</small>
        </span>
      </span>
      {leaves && (
        <>
          <div className="book-inside" aria-hidden="true">
            {inside}
          </div>
          <div className="book-leaves" aria-hidden="true">
            {leaves.map((l, i) => (
              <div
                key={i}
                className="book-leaf"
                style={{ "--i": i } as React.CSSProperties}
              >
                <div className="leaf-face leaf-front">{l.front}</div>
                <div className="leaf-face leaf-back">{l.back}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
