import { KlMark } from "@/components/kl-mark";
import { LedgerRule } from "@/components/motion";
import { LEGAL_DOCS, legalPath } from "@/lib/legal";
import {
  ACN,
  DESCRIPTOR,
  LEGAL_NAME,
  PRODUCT,
  RECORD_REVISED,
  SITE_NAME,
  SOCIAL,
} from "@/lib/site";

/**
 * One column of the footer: a heading, then a list of links.
 *
 * The heading is .type-label lifted to chalk. That class is the site's small
 * uppercase sans label and it is deliberately NOT mono here: a column heading
 * names a group, and mono is reserved for things that are true and countable.
 * The lift to chalk is the whole hierarchy, and it works because Tailwind
 * utilities outrank @layer components, so text-chalk beats the class's own
 * chalk-3.
 */
function FooterColumn({
  heading,
  links = [],
  children,
}: {
  heading: string;
  links?: { href: string; label: string; external?: boolean }[];
  /** Supplied instead of `links` when the column has to resolve its own hrefs. */
  children?: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="type-label text-chalk">{heading}</h2>
      {children ?? (
      <ul className="mt-5 flex flex-col gap-3">
        {links.map(({ href, label, external }) => (
          <li key={href}>
            <a
              href={href}
              // Leaving the studio's own page is a detour, not a departure, so
              // the outbound Studio links open a new tab (Kai, 2026-09-11).
              // noopener without noreferrer, so darce.app still sees where a
              // visit came from.
              {...(external ? { target: "_blank", rel: "noopener" } : null)}
              className="type-footer-link"
            >
              {/* The screen reader note sits INSIDE the label, so the label's
                  slide rule, which matches direct child spans, never sees it. */}
              <span>
                {label}
                {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
              </span>
            </a>
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}

/**
 * The colophon. Rebuilt 2026-08-30 at Kai's call, to the structure of the
 * reference he supplied: a mark on the left, then headed columns of links.
 *
 * This replaces "one rule, four lines, no columns", which had been the footer's
 * stated form since the site was built. The old version was three wrapping mono
 * rows at one size and one grey, so the page opened on the largest type on the
 * site and closed on the smallest, with the five sections it had just scrolled
 * through not listed at all. DESIGN.md's Layout section has been updated rather
 * than left contradicting this file.
 *
 * What survives the change, because it was never the problem:
 *
 *   - No social row, no back to top, no form, no newsletter. The site has no
 *     conversion goal and this is still not the place to grow one.
 *   - Everything here is checkable. The Documents column is printed from
 *     LEGAL_DOCS, so it cannot drift from the documents that actually exist.
 *     "The page" column went with the sections on 2026-09-09.
 *   - The identity line stays mono, because an ACN and a revision date are
 *     exactly the countable facts mono is reserved for.
 *
 * The wordmark is deliberately NOT a link. A footer logo that scrolls you back
 * to the top is a back-to-top control in a costume, and DESIGN.md bans those.
 */
export function SiteFooter() {
  return (
    <footer className="section-step-rest pb-[clamp(32px,6vh,72px)]">
      {/*
        The rule takes its index here. Everywhere else the two anchored facts
        are a section number and a section name; the last one on the document is
        the record and the date it was revised, which is what a logbook closes
        on.
      */}
      <LedgerRule
        index="Record"
        fact={`Revised ${RECORD_REVISED.replace(/-/g, ".")}`}
      />

      <div className="mt-[clamp(48px,7vh,88px)] grid gap-x-8 gap-y-[clamp(40px,6vh,64px)] sm:grid-cols-2 lg:grid-cols-12">
        {/* The mark, and the three words as a sentence. */}
        <div className="sm:col-span-2 lg:col-span-5">
          <p className="flex items-center gap-4 text-chalk">
            <KlMark className="h-10" decorative />
            <span className="type-wordmark type-wordmark-lg">{SITE_NAME}</span>
          </p>
          <p className="type-body mt-4 max-w-[34ch]">{DESCRIPTOR}</p>
        </div>

        <div className="lg:col-span-2 lg:col-start-8">
          <FooterColumn
            heading="Studio"
            links={[
              { href: PRODUCT.href, label: PRODUCT.name.toLowerCase() + ".app", external: true },
              ...SOCIAL.map(({ href, label }) => ({ href, label, external: true })),
            ]}
          />
        </div>

        <div className="lg:col-span-3 lg:col-start-10">
          <FooterColumn
            heading="Documents"
            links={LEGAL_DOCS.map((d) => ({
              href: legalPath(d.slug),
              label: d.shortTitle,
            }))}
          />
        </div>
      </div>

      {/*
        The identity line, under its own hairline. Mono, because every value in
        it is checkable, and last because it is the smallest claim on the page.
      */}
      <p className="type-ledger mt-[clamp(48px,7vh,88px)] flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-8">
        {[LEGAL_NAME, `ACN ${ACN}`, "Australia"].map((item, i) => (
          <span key={item} className="flex items-center gap-x-3">
            {i > 0 ? <span aria-hidden="true">·</span> : null}
            {item}
          </span>
        ))}
      </p>
    </footer>
  );
}
