import { coverSize, type Book } from "@/lib/library";

/**
 * One CSS 3D book: the cover image is the front face, with a spine carrying
 * the title, a page block, a back board and a top and bottom built in
 * globals.css (.book-3d).
 * Its thickness comes from --t, which the pile and the reading card set from
 * `pages`. No script. The reading card decodes its cover in sync so it is
 * never blank as it lands.
 */
export function Book3D({
  book,
  decoding = "async",
}: {
  book: Book;
  decoding?: "async" | "sync";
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
    </div>
  );
}
