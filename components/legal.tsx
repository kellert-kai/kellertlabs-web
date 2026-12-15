import Link from "next/link";

import { LegalDock, LegalTextSize } from "@/components/legal-reader";

import {
  ABN_DISPLAY,
  COMPANY,
  EFFECTIVE_DATE,
  EFFECTIVE_DATE_ISO,
  LEGAL_DOCS,
  getDoc,
  legalPath,
  otherDocs,
} from "@/lib/legal";

/* ------------------------------------------------------------------ *
 * Content model
 *
 * Documents are authored as data (arrays of blocks) rather than JSX so
 * the prose stays clean and the table of contents, anchors and
 * cross-links generate themselves. Ported from the DARCE product centre,
 * re-skinned to this site's achromatic system: no colour, no cards, no
 * Anton. Callouts are a recessed field with a hairline, never a warn-red.
 *
 * Inline cross-references use a lightweight token in any string:
 *   [[Terms of Use]]              → links to the matching legal document
 *   [[OAIC|https://oaic.gov.au]]  → external link (opens in a new tab)
 *
 * The body of every document is rendered statically, not behind a scroll
 * reveal: legal text must be readable with JavaScript off.
 * ------------------------------------------------------------------ */

export type LegalBlock =
  | { p: string }
  | { lead: string; p: string } // paragraph with a bold lead-in term
  | { sub: string } // h3 subheading
  | { list: string[] }
  | { numbered: string[] }
  | { callout: string; title?: string };

export type LegalSection = {
  id: string;
  heading: string;
  blocks: LegalBlock[];
};

/* ---------- inline text rendering (cross-links) ---------- */

const TOKEN = /\[\[([^\]]+)\]\]/g;
const linkClass =
  "text-chalk underline decoration-chalk-3 underline-offset-[0.22em] transition-colors duration-200 hover:decoration-chalk";

function renderInline(text: string, keyPrefix: string) {
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  let i = 0;
  while ((m = TOKEN.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const inner = m[1];
    const [label, url] = inner.split("|");
    if (url) {
      out.push(
        <a
          key={`${keyPrefix}-${i}`}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          {label}
        </a>,
      );
    } else {
      const target = LEGAL_DOCS.find(
        (d) =>
          d.title.toLowerCase() === label.toLowerCase() ||
          d.shortTitle.toLowerCase() === label.toLowerCase(),
      );
      if (target) {
        out.push(
          <Link key={`${keyPrefix}-${i}`} href={legalPath(target.slug)} className={linkClass}>
            {label}
          </Link>,
        );
      } else {
        out.push(label);
      }
    }
    last = m.index + m[0].length;
    i += 1;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/* ---------- block renderer ---------- */

/** A dash bullet in chalk-3. Achromatic: the palette's one accent is reserved
 *  for live measurement and never appears in running text. */
function Bullet() {
  return <span aria-hidden className="mt-[0.7em] h-px w-3 shrink-0 bg-chalk-3" />;
}

function Block({ block, k }: { block: LegalBlock; k: string }) {
  if ("sub" in block) {
    return (
      <h3 className="type-subhead mt-8 mb-1">
        {renderInline(block.sub, k)}
      </h3>
    );
  }
  if ("list" in block) {
    return (
      <ul className="my-4 flex list-none flex-col gap-2.5">
        {block.list.map((item, idx) => (
          <li key={idx} className="type-body flex gap-3">
            <Bullet />
            <span>{renderInline(item, `${k}-li-${idx}`)}</span>
          </li>
        ))}
      </ul>
    );
  }
  if ("numbered" in block) {
    return (
      <ol className="my-4 flex list-none flex-col gap-2.5">
        {block.numbered.map((item, idx) => (
          <li key={idx} className="type-body flex gap-3">
            <span aria-hidden className="type-ledger mt-[0.15em] shrink-0 text-chalk-3">
              {String(idx + 1).padStart(2, "0")}
            </span>
            <span>{renderInline(item, `${k}-ol-${idx}`)}</span>
          </li>
        ))}
      </ol>
    );
  }
  if ("callout" in block) {
    // A recessed field with a hairline. No colour: on this site colour means
    // live measurement, and a legal warning is neither live nor a measurement.
    return (
      <div className="glass-panel my-5 p-5">
        {block.title && <p className="type-label mb-1.5 text-chalk-3">{block.title}</p>}
        <p className="type-body text-chalk">{renderInline(block.callout, k)}</p>
      </div>
    );
  }
  if ("lead" in block) {
    return (
      <p className="type-body my-4">
        <strong className="font-semibold text-chalk">
          {renderInline(block.lead, `${k}-lead`)}{" "}
        </strong>
        {renderInline(block.p, k)}
      </p>
    );
  }
  return <p className="type-body my-4">{renderInline(block.p, k)}</p>;
}

/* ---------- the document shell ---------- */

export function LegalArticle({
  slug,
  intro,
  keyPoints,
  sections,
}: {
  slug: string;
  intro: string[];
  keyPoints?: string[];
  sections: LegalSection[];
}) {
  const doc = getDoc(slug);
  const related = otherDocs(slug);

  return (
    <main
      id="main"
      className="legal-doc page-top mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)] pb-[clamp(80px,12vh,160px)]"
    >
      {/* breadcrumb */}
      <Link
        href="/legal"
        className="type-ledger inline-flex items-center gap-2 text-chalk-3 transition-colors duration-200 hover:text-chalk"
      >
        <span aria-hidden>←</span> All legal documents
      </Link>

      <h1 className="type-display-2 mt-[clamp(24px,4vh,56px)] max-w-[18ch] text-chalk">
        {doc.title}
      </h1>

      <p className="type-ledger mt-6 text-chalk-3">
        {COMPANY.legalName} · {ABN_DISPLAY} · {COMPANY.country} · Last updated{" "}
        <time dateTime={EFFECTIVE_DATE_ISO}>{EFFECTIVE_DATE}</time>
      </p>

      <div className="legal-size-slot">
        <LegalTextSize />
      </div>

      {/* intro */}
      <div className="legal-text mt-10 max-w-[68ch] border-t border-line pt-10">
        {intro.map((para, idx) => (
          <p key={idx} className="type-lede mb-4 last:mb-0">
            {renderInline(para, `intro-${idx}`)}
          </p>
        ))}
      </div>

      {/* plain-English summary */}
      {keyPoints && keyPoints.length > 0 && (
        <div className="legal-text glass-panel mt-10 max-w-[68ch] p-6">
          <p className="type-label text-chalk-3">In plain English</p>
          <ul className="mt-4 flex list-none flex-col gap-2.5">
            {keyPoints.map((point, idx) => (
              <li key={idx} className="type-body flex gap-3">
                <Bullet />
                <span>{renderInline(point, `kp-${idx}`)}</span>
              </li>
            ))}
          </ul>
          <p className="type-note mt-5">
            This summary is for convenience only and is not part of the agreement. The full
            text below governs.
          </p>
        </div>
      )}

      {/*
        Contents and body share one grid from lg, which is what lets the contents
        stick. These documents are the longest reading on the site and this is
        the only navigational aid they have; as a block halfway up the page it
        was only useful before the reader started, which is the one moment they
        do not yet know what they are looking for.

        Below lg it is an ordinary bordered block in the flow, in its original
        position and document order, so the small screen is unchanged and the
        rail is a pure enhancement. `self-start` is load-bearing: a grid item
        stretches to its row by default, and a stretched sticky element has no
        room to move in. The max-height keeps a long contents list scrollable
        rather than letting it run past the bottom of the viewport.

        top-[90px] clears the bar's 74px lower edge with 16px, the same figure
        the register rail reserves.
      */}
      <div className="mt-12 lg:grid lg:grid-cols-12 lg:gap-8">
        <nav
          aria-label="Contents"
          className="legal-toc glass-panel max-w-[68ch] p-6 lg:sticky lg:top-[90px] lg:col-span-3 lg:col-start-10 lg:row-start-1 lg:max-h-[calc(100svh-120px)] lg:max-w-none lg:self-start lg:overflow-y-auto"
        >
          <p className="type-label text-chalk-3">Contents</p>
          <ol className="mt-4 flex list-none flex-col gap-2">
            {sections.map((s, idx) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="group flex gap-4 text-chalk-2 transition-colors duration-200 hover:text-chalk"
                >
                  <span className="type-ledger shrink-0 text-chalk-3">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="underline-offset-[0.22em] group-hover:underline">
                    {s.heading}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* body */}
        <div className="mt-14 flex flex-col gap-14 lg:col-span-9 lg:col-start-1 lg:row-start-1 lg:mt-0">
        {sections.map((s, idx) => (
          <section
            key={s.id}
            id={s.id}
            className="grid scroll-mt-24 gap-4 lg:grid-cols-12 lg:gap-8"
          >
            <div className="lg:col-span-4">
              <div className="type-ledger text-chalk-3">
                {String(idx + 1).padStart(2, "0")}
              </div>
              <h2 className="legal-heading mt-2 max-w-[22ch] text-chalk">{s.heading}</h2>
            </div>
            <div className="legal-text max-w-[68ch] lg:col-span-8">
              {s.blocks.map((block, bIdx) => (
                <Block key={bIdx} block={block} k={`${s.id}-${bIdx}`} />
              ))}
            </div>
          </section>
        ))}
        </div>
      </div>

      {/* Previous and Next section, on a phone (Big and steady, 2026-12-15).
          It rides the bottom of the screen while the sections are read and
          comes to rest here, under the last one. */}
      <LegalDock count={sections.length} />

      {/* contact */}
      <div className="mt-16 max-w-[68ch] border-t border-line pt-10">
        <h2 className="type-title text-chalk">Questions about this document?</h2>
        <p className="type-body mt-3">
          Contact {COMPANY.legalName} at{" "}
          <a href={`mailto:${COMPANY.contactEmail}`} className={linkClass}>
            {COMPANY.contactEmail}
          </a>
          . We aim to respond within a reasonable time.
        </p>
      </div>

      {/* related */}
      <div className="mt-12 max-w-[68ch]">
        <p className="type-label text-chalk-3">Related documents</p>
        <ul className="mt-4 grid list-none gap-x-8 gap-y-3 sm:grid-cols-2">
          {related.map((d) => (
            <li key={d.slug}>
              <Link
                href={legalPath(d.slug)}
                className="group flex items-center justify-between gap-3 border-b border-line pb-3 text-chalk-2 transition-colors duration-200 hover:text-chalk"
              >
                <span>{d.shortTitle}</span>
                <span
                  aria-hidden
                  className="text-chalk-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                >
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
