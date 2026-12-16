import { AgentLink } from "@/components/agent-link";
import { KlBuild } from "@/components/kl-build";
import { KlMark } from "@/components/kl-mark";
import { LogoTap } from "@/components/logo-tap";
import { LEGAL_DOCS, legalPath } from "@/lib/legal";
import {
  ABN,
  CONTACT_EMAIL,
  LEGAL_NAME,
  LOCATION,
  PRODUCT,
  SHELL,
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
      <h2 className="type-footer-heading">{heading}</h2>
      {children ?? (
      <ul className="mt-4 flex flex-col gap-3">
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

/** Line icons for the two social accounts, drawn at 20px in currentColor. */
function SocialIcon({ name }: { name: string }) {
  if (name === "Instagram") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M13.5 21v-7.5h2.5M10.5 13.5h3M13.5 21V10a2.5 2.5 0 0 1 2.5-2.5h1" />
    </svg>
  );
}

const PRODUCTS = [
  { href: PRODUCT.href, label: "Darce" },
  { href: "https://heyekho.com", label: "Ekho" },
];

/** "© 2026 Kellert Labs Pty Ltd", the ABN and the place: one part a line. */
function CompanyLine({ className }: { className: string }) {
  const year = new Date().getFullYear();
  return (
    <p className={`type-body flex flex-col gap-1 text-chalk-2 ${className}`}>
      <span>
        © {year} {LEGAL_NAME}
      </span>
      <span>ABN {ABN}</span>
      <span>{LOCATION}</span>
    </p>
  );
}

/**
 * The footer. Rebuilt 2026-12-06 at Kai's call to the structure of the DARCE
 * footer ("make a footer exactly like this"): a black band on every page with
 * the mark, the line and the contact row on the left, then headed columns.
 * That reverses two older rules here on purpose: it now has a row of social
 * icons, and the company line moved from a mono ledger row to body type.
 *
 * The band keeps its own colours (`.site-footer` in globals.css), so it
 * does not follow the scroll fade. It is black under the home page's white
 * tail, and inverted to white on the other pages (Kai, 2026-12-09), with the
 * mark switching between its light and dark files to match. The legal pages
 * are the exception: plain white with the black band (Kai, 2026-12-15).
 *
 * Still true: no form, no newsletter, no back to top. Legal is printed from
 * LEGAL_DOCS, so it cannot drift from the documents that exist.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className={`${SHELL} pb-[clamp(40px,6vh,72px)] pt-[clamp(40px,6vh,64px)]`}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          {/* Brand: mark and wordmark, then email and socials. */}
          <div className="col-span-2 flex flex-col gap-3 lg:col-span-1">
            {/* A tap builds the mark, as the bar's does (Kai, 2026-12-16). */}
            <LogoTap label={`${SITE_NAME} home`} onArrive={false} className="flex w-fit items-center gap-3 text-chalk">
              <span className="nav-mark foot-build">
                <KlMark className="h-7 foot-mark-light" decorative fixed="light" />
                <KlMark className="h-7 foot-mark-dark" decorative fixed="dark" />
                <KlBuild id="fb" />
              </span>
              <span className="type-wordmark type-wordmark-lg">{SITE_NAME}</span>
            </LogoTap>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a href={`mailto:${CONTACT_EMAIL}`} className="type-footer-link no-arrow">
                <span>{CONTACT_EMAIL}</span>
              </a>
              <ul className="-ml-[10px] flex list-none items-center">
                {SOCIAL.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener"
                      aria-label={`${SITE_NAME} on ${s.label} (opens in a new tab)`}
                      className="grid h-10 w-10 place-items-center text-chalk transition-opacity duration-200 hover:opacity-70"
                    >
                      <SocialIcon name={s.label} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <CompanyLine className="mt-3 hidden lg:flex" />
          </div>

          <div className="flex flex-col gap-10 lg:contents">
            <FooterColumn
              heading="Products"
              links={PRODUCTS.map((p) => ({ ...p, external: true }))}
            />
            <FooterColumn heading="Company">
              <ul className="mt-4 flex flex-col gap-3">
                {[
                  { href: "/press", label: "Press Centre" },
                  { href: "/story", label: "Our Story" },
                ].map(({ href, label }) => (
                  <li key={href}>
                    <a href={href} className="type-footer-link">
                      <span>{label}</span>
                    </a>
                  </li>
                ))}
                {/* Last, as on darce.app's footer (Kai, 2026-12-16). */}
                <li>
                  <AgentLink />
                </li>
              </ul>
            </FooterColumn>
          </div>

          <FooterColumn
            heading="Legal"
            links={LEGAL_DOCS.map((d) => ({
              href: legalPath(d.slug),
              label: d.shortTitle,
            }))}
          />

          {/* Below lg the company line closes the footer. */}
          <CompanyLine className="col-span-2 lg:hidden" />
        </div>
      </div>
    </footer>
  );
}
