/**
 * The KL monogram, from kl-brand-assets/svg, used as-is (never recoloured,
 * redrawn or stretched; the full stop stays at 50%).
 *
 * This site's palette is not fixed: the scroll fade takes the whole page from
 * graphite to chalk through --bg (globals.css, THE SCROLL FADE). So the mark is
 * both official files stacked, the light mark for dark ground and the dark mark
 * for light ground, cross-faded by the same --bg. At rest and under reduced
 * motion --bg is 0 and only the light mark shows.
 *
 * Height comes from the caller (24 to 40px, the brand's header range); width
 * follows the 1.9:1 viewBox.
 */
export function KlMark({
  className = "h-6",
  decorative = false,
  fixed,
}: {
  className?: string;
  /** True when the name is already written beside it, so it is not read twice. */
  decorative?: boolean;
  /** "light" always shows the light mark, for surfaces that stay dark (the
   *  footer); "dark" always shows the dark mark, for surfaces that stay light
   *  (the top bar, white since 2026-12-08). */
  fixed?: "light" | "dark";
}) {
  if (fixed) {
    return (
      <span className={`kl-mark ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/logo/kl-mark-${fixed}.svg`} alt={decorative ? "" : "Kellert Labs"} width={190} height={100} />
      </span>
    );
  }
  return (
    <span className={`kl-mark ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/kl-mark-light.svg" alt={decorative ? "" : "Kellert Labs"} width={190} height={100} className="kl-mark-on-dark" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/kl-mark-dark.svg" alt="" width={190} height={100} className="kl-mark-on-light" />
    </span>
  );
}
