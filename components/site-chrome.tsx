import { LedgerRule } from "@/components/motion";
import {
  ACN,
  CONTACT_EMAIL,
  LEGAL_NAME,
  PRODUCT,
  RECORD_REVISED,
  SITE_NAME,
} from "@/lib/site";

/** One record line: items separated by a middot that is free to wrap. */
function Record({ items }: { items: React.ReactNode[] }) {
  return (
    <p className="type-ledger flex flex-wrap items-center gap-x-3 gap-y-1">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-x-3">
          {i > 0 ? <span aria-hidden="true">·</span> : null}
          {item}
        </span>
      ))}
    </p>
  );
}

/**
 * The nav is the wordmark and nothing else.
 *
 * A single-page site with no conversion goal has nowhere to navigate to, so a
 * menu would be furniture. An earlier version carried a scrolling section
 * readout on the right; it went when the section numbers went, because a
 * position indicator for an unnumbered page is decoration that moves on its
 * own, on a scroll it did not cause the reader to make, and the page's
 * doctrine is that motion is caused, never ambient.
 */
export function SiteNav() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 h-14">
      <div className="mx-auto flex h-full max-w-[1512px] items-center px-[clamp(20px,4.5vw,88px)]">
        <a
          href="#main"
          className="type-ledger pointer-events-auto text-chalk transition-opacity duration-200 hover:opacity-70"
        >
          {SITE_NAME}
        </a>
      </div>
    </header>
  );
}

/**
 * One rule, three lines, no columns. No social row, no back to top, no form.
 * Everything here is checkable, which is why it is all set in mono.
 */
export function SiteFooter() {
  return (
    <footer className="mt-[clamp(112px,16vh,224px)] pb-[clamp(32px,6vh,72px)]">
      <LedgerRule fact={`Record revised ${RECORD_REVISED.replace(/-/g, ".")}`} />
      {/*
        Flex-wrap with a gap rather than "&nbsp;·&nbsp;" between items. The
        non-breaking spaces made each separator unbreakable, so the link line
        could not wrap and pushed the document 43px past a 320px viewport,
        giving the whole page horizontal scroll on the narrowest real phones.
        The separators are decorative and hidden from assistive tech.
      */}
      <div className="mt-8 flex flex-col gap-3">
        <Record items={[LEGAL_NAME, `ACN ${ACN}`, "Australia"]} />
        <Record
          items={[
            <a key="d" href={PRODUCT.href} rel="noopener" className="hover:text-chalk">
              darce.app
            </a>,
            <a key="m" href={`mailto:${CONTACT_EMAIL}`} className="hover:text-chalk">
              {CONTACT_EMAIL}
            </a>,
            <a key="p" href="/privacy" className="hover:text-chalk">
              Privacy
            </a>,
          ]}
        />
      </div>
    </footer>
  );
}
