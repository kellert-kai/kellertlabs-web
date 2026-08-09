/**
 * Site-wide constants. Single source of truth for naming, legal identity and
 * metadata. Deliberately compile-time rather than env vars: this site has no
 * environment-specific values, so a preview deployment is a byte-identical
 * proof of production behaviour.
 */

export const SITE_NAME = "Kellert Labs";
export const LEGAL_NAME = "Kellert Labs Pty Ltd";
export const SITE_URL = "https://kellertlabs.com";

/** Registered 2026-08-08. Rendered in the About section, footer and JSON-LD. */
export const ACN = "701 212 213";
export const REGISTERED_ON = "2026-08-08";

export const DESCRIPTOR = "A research studio for human performance.";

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
