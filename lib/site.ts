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
/** Kellert Labs Pty Ltd's ABN (the same number darce.app shows). */
export const ABN = "90 701 212 213";
/** Where the studio is, as the footer prints it. */
export const LOCATION = "Sunshine Coast, Australia";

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
/**
 * The studio's own social accounts, in the order the footer lists them.
 * Checked live in a real browser on 2026-09-11 (a script cannot check either:
 * Instagram serves logged-out requests the same shell whether or not an
 * account exists, and Facebook refuses scripted requests outright).
 *
 * Facebook is linked by its NUMERIC Page URL because facebook.com/kellertlabs
 * still resolves to "This content isn't available": Facebook withholds a
 * username until a new Page has activity. Swap it once that name is claimed,
 * and check it resolves before shipping.
 */
export const SOCIAL = [
  { label: "Instagram", href: "https://www.instagram.com/kellertlabs/" },
  { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61593461696765" },
] as const;

/**
 * The products section on the home page (added 2026-12-09, Kai). Every line is
 * the product's own words from its live site, checked that day: darce.app's
 * headline and logo line, heyekho.com's headline and its one status line.
 * Update them here when those sites change; never write claims of our own.
 */
export const PRODUCTS = [
  {
    slug: "darce",
    name: "DARCE",
    href: "https://darce.app",
    host: "darce.app",
    line: "The app for martial artists.",
    sub: "Film a round. Get the breakdown.",
    status: "Private beta",
    logo: { src: "/products/darce-logo.svg", w: 244, h: 64 },
  },
  {
    slug: "ekho",
    name: "Ekho",
    href: "https://heyekho.com",
    host: "heyekho.com",
    // The site's own headline is drawn in the card's voice panel, so the tile does not say it twice.
    line: "Something new is on the way.",
    sub: "",
    status: "Coming soon",
    logo: { src: "/products/ekho-wordmark.svg", w: 1950, h: 700 },
  },
] as const;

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

/**
 * Where the open Library book stops being a spread and folds top to bottom.
 * `app/globals.css` keeps its own copy in the media query it cannot read this
 * from; the two must move together.
 */
export const BOOK_FOLD = "(max-width: 47.99rem)";
