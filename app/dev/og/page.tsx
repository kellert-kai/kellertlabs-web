import { notFound } from "next/navigation";

import { SITE_NAME, WORDS } from "@/lib/site";

/**
 * The Open Graph image, as a page. `npm run og` screenshots this route at
 * 1200x630 into app/opengraph-image.png with the dev server up; the route
 * itself never ships. Re-run it whenever WORDS or the descriptor change: the
 * picture is what a human sees when the link is pasted, and it does not
 * follow a string edit on its own.
 *
 * Width: 1200 minus 64 padding a side is 1072px at 96px type; "Motivation"
 * measures 7.18em in this face, 689px. Fits.
 */
export default function OgPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div
      className="relative flex flex-col justify-between bg-void text-chalk"
      style={{ width: 1200, height: 630, padding: 64 }}
    >
      <style>{`header, footer, nextjs-portal { display: none !important; } body { background: var(--color-void); }`}</style>
      <span className="type-ledger whitespace-nowrap">{SITE_NAME}</span>
      <h1
        className="uppercase"
        style={{
          fontFamily: "var(--font-archivo), sans-serif",
          fontVariationSettings: '"wght" 640, "wdth" 118',
          fontSize: 96,
          lineHeight: 0.84,
          letterSpacing: "-0.035em",
          whiteSpace: "nowrap",
        }}
      >
        {WORDS.map((w, i) => (
          <span key={w}>
            {i > 0 ? <br /> : null}
            {w}
          </span>
        ))}
      </h1>
      <p className="type-ledger">kellertlabs.com</p>
    </div>
  );
}
