import { DotTitle } from "@/components/dot-title";
import { PRODUCTS, SHELL } from "@/lib/site";

/**
 * Products, straight after the three words (Kai, 2026-12-09). One heading,
 * then one tile per product in THAT PRODUCT'S OWN colours with a real
 * snapshot of it, each tile a link out to the product's site (new tab).
 * Kai, same day: no subtitle, no ledger rule, "products to products".
 *
 * DARCE: the app's red (#B91F00) with two real app screens from darce-web
 * (public/products/darce-*.avif, 440px AVIF, lazy). Ekho: heyekho.com's
 * green-black, cream and sage, with the live site drawn in HTML as a
 * browser window (no image, so it is sharp at every size and costs nothing).
 * The only motion is the snapshot lifting on hover or press.
 */

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="square">
      <path d="M5 11 11 5M6 5h5v5" />
    </svg>
  );
}

function DarceShot() {
  return (
    <span className="pshot pshot-darce" aria-hidden="true">
      <span className="phone phone-back">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/products/darce-train.avif" alt="" width={440} height={956} loading="lazy" decoding="async" />
      </span>
      <span className="phone phone-front">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/products/darce-home.avif" alt="" width={440} height={956} loading="lazy" decoding="async" />
      </span>
    </span>
  );
}

function EkhoShot() {
  return (
    <span className="pshot pshot-ekho" aria-hidden="true">
      <span className="browser">
        <span className="browser-bar">
          <span className="browser-dots">
            <i />
            <i />
            <i />
          </span>
          <span className="browser-url">heyekho.com</span>
        </span>
        <span className="browser-page">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="ekho-mark" src="/products/ekho-wordmark.svg" alt="" width={1950} height={700} loading="lazy" decoding="async" />
          <span className="ekho-card">
            <span className="ekho-h">
              Speak freely. <em>Ekho</em> keeps up.
            </span>
            <span className="ekho-s">Something new is on the way.</span>
          </span>
        </span>
      </span>
    </span>
  );
}

export function Products() {
  return (
    <section id="products" className={`products ${SHELL}`} aria-labelledby="products-title">
      <DotTitle name="products" id="products-title" label="Products" />
      <ul className="products-grid">
        {PRODUCTS.map((p) => (
          <li key={p.slug}>
            <a
              href={p.href}
              target="_blank"
              rel="noopener"
              className={`product product-${p.slug}`}
              aria-label={`${p.name}. ${p.line} ${p.status}. Visit ${p.host} (opens in a new tab)`}
            >
              <span className="product-head">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="product-logo"
                  src={p.logo.src}
                  alt=""
                  width={p.logo.w}
                  height={p.logo.h}
                  loading="lazy"
                  decoding="async"
                />
                <span className="product-status">{p.status}</span>
              </span>
              <span className="product-copy">
                <span className="product-line">{p.line}</span>
                {p.sub ? <span className="product-sub">{p.sub}</span> : null}
                <span className="product-cta">
                  {p.host}
                  <Arrow />
                </span>
              </span>
              {p.slug === "darce" ? <DarceShot /> : <EkhoShot />}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
