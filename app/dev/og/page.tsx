import { notFound } from "next/navigation";

import { PoseSvg } from "@/components/pose-svg";
import { REGISTER, SHIPPING_COUNT } from "@/lib/register";

/**
 * The source artwork for the social preview image, rendered as a real page at
 * exactly 1200x630 and screenshotted into app/opengraph-image.png by
 * `npm run og`.
 *
 * Why not Next's ImageResponse: for one fixed image that changes about never,
 * a dynamic OG route costs a serverless invocation on every crawl and every
 * unfurl, and it re-implements the design in a Satori subset of CSS that does
 * not support the variable-font axis this brand is built on. Screenshotting the
 * real page uses the real Archivo at the real width, and ships a static file.
 *
 * Not reachable in production.
 */
export default function DevOg() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div
      className="relative flex flex-col justify-between overflow-hidden bg-void"
      style={{ width: 1200, height: 630, padding: 64 }}
    >
      {/* The root layout wraps every route, so the site nav and footer render
          into the frame and the nav duplicates the wordmark. Next's dev
          indicator lands in the corner too. All three are hidden for the
          capture only; this route never ships. */}
      <style>{`
        header, footer, nextjs-portal { display: none !important; }
        body { background: var(--color-void); }
      `}</style>
      <div className="flex items-center gap-4">
        <span className="type-ledger whitespace-nowrap">Kellert Labs</span>
        <span className="h-px flex-1 bg-line-lit" />
        <span className="type-ledger whitespace-nowrap">
          {REGISTER.length} lines · {SHIPPING_COUNT} shipping
        </span>
      </div>

      {/*
        Sized for a thumbnail, not for a page. At the size this renders in a
        chat app the four-line hero headline would be illegible, so the OG cut
        drops to three words a line and leans on the figure to carry it.
      */}
      <h1
        className="relative z-10 uppercase text-chalk"
        style={{
          fontFamily: "var(--font-archivo), sans-serif",
          fontVariationSettings: '"wght" 640, "wdth" 118',
          fontSize: 80,
          lineHeight: 0.84,
          letterSpacing: "-0.035em",
          whiteSpace: "nowrap",
        }}
      >
        A research
        <br />
        studio for
        <br />
        human
        <br />
        performance
      </h1>

      <p className="type-ledger">kellertlabs.com</p>

      <div
        className="absolute"
        style={{ right: 56, top: 96, bottom: 72, width: 300 }}
        aria-hidden="true"
      >
        <PoseSvg idPrefix="og" className="h-full w-full" />
      </div>
    </div>
  );
}
