import { LedgerRule } from "@/components/motion";
import {
  ACN,
  CONTACT_EMAIL,
  LEGAL_NAME,
  PRODUCT,
  RECORD_REVISED,
  SITE_NAME,
} from "@/lib/site";

/**
 * The nav is the wordmark and nothing else.
 *
 * A single-page site with no conversion goal has nowhere to navigate to, so a
 * menu would be furniture. An earlier version carried a scrolling section
 * readout on the right; it went when the section numbers went, because a
 * position indicator for an unnumbered page is decoration that moves, and the
 * page's motion budget is spent on three things that are not this.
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
      <div className="mt-8 flex flex-col gap-3">
        <p className="type-ledger">
          {LEGAL_NAME} &nbsp;·&nbsp; ACN {ACN} &nbsp;·&nbsp; Australia
        </p>
        <p className="type-ledger">
          <a href={PRODUCT.href} rel="noopener" className="hover:text-chalk">
            darce.app
          </a>
          &nbsp;·&nbsp;
          <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-chalk">
            {CONTACT_EMAIL}
          </a>
          &nbsp;·&nbsp;
          <a href="/privacy" className="hover:text-chalk">
            Privacy
          </a>
        </p>
      </div>
    </footer>
  );
}
