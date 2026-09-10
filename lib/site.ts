/**
 * Site-wide constants. Single source of truth for naming, legal identity and
 * metadata. Deliberately compile-time rather than env vars: this site has no
 * environment-specific values, so a preview deployment is a byte-identical
 * proof of production behaviour.
 */

export const SITE_NAME = "Kellert Labs";
export const LEGAL_NAME = "Kellert Labs Pty Ltd";
export const SITE_URL = "https://kellertlabs.com";

/** Registered 2026-08-08. Rendered in the footer and the JSON-LD. */
export const ACN = "701 212 213";
export const REGISTERED_ON = "2026-08-08";

/**
 * The three words the page is, since 2026-09-09, and the one line under the
 * mark in the footer. Everything the site used to argue was removed at Kai's
 * call the same day; the tree from that morning is archived beside the repo.
 */
export const WORDS = ["Motivation", "Discipline", "Obsession"] as const;
export const DESCRIPTOR = "Motivation, discipline, obsession.";

/** The one description, for the meta tag, Open Graph and the JSON-LD Organization. */
export const SITE_DESCRIPTION =
  "Kellert Labs Pty Ltd is a one-person studio in Australia and the company behind DARCE. Motivation, discipline, obsession.";

export const CONTACT_EMAIL = "kai@kellertlabs.com";

/** The only outbound link on the site. */
export const PRODUCT = {
  name: "DARCE",
  href: "https://darce.app",
  status: "Shipping October 2026",
} as const;

/**
 * Stamped into the footer as RECORD REVISED. Wired to the build so it can never
 * go stale: a date that is not maintained is worse than no date at all.
 */
export const RECORD_REVISED = new Date().toISOString().slice(0, 10);

/**
 * The page shell: the 1512px measure and its responsive gutter.
 *
 * Shared by the page, the legal centre and the footer.
 */
export const SHELL = "mx-auto max-w-[1512px] px-[clamp(20px,4.5vw,88px)]";
