/**
 * The pieces of the KL logo build, drawn over a mark while it plays: the bar's
 * mark (site-nav.tsx) and, since 2026-12-16 (Kai), the footer's. LogoTap sets
 * `data-play` on the link around it; the motion is CSS (globals.css, THE
 * BAR'S LOGO BUILD). `id` keeps the clip paths apart when both are on a page.
 */
export function KlBuild({ id }: { id: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 190 100" className="nav-build">
      <defs>
        <clipPath id={`${id}-lm`}><rect x={-60} y={-60} width={145} height={200} /></clipPath>
        <clipPath id={`${id}-rm`}><rect x={105} y={-60} width={140} height={200} /></clipPath>
        <clipPath id={`${id}-rl`}><rect x={20} y={-60} width={225} height={200} /></clipPath>
      </defs>
      <g className="lb-drop lb-drop-mid">
        <rect className="lb-piece lb-sink lb-sink-mid" x={85} y={80} width={20} height={20} />
      </g>
      <rect className="lb-piece lb-4" x={85} y={0} width={20} height={100} />
      <g clipPath={`url(#${id}-lm)`}>
        <g className="lb-drop lb-drop-end">
          <rect className="lb-piece lb-sink lb-sink-end" x={0} y={80} width={20} height={20} />
        </g>
      </g>
      <rect className="lb-piece lb-1" x={0} y={0} width={20} height={100} />
      <g clipPath={`url(#${id}-rl)`}>
        <polygon className="lb-piece lb-2" points="30,0 75,0 30,45" />
      </g>
      <g clipPath={`url(#${id}-lm)`}>
        <g className="lb-slide lb-slide-l">
          <polygon className="lb-piece lb-3" points="30,55 30,100 75,100" />
        </g>
      </g>
      <g clipPath={`url(#${id}-rm)`}>
        <g className="lb-slide lb-slide-r">
          <polygon className="lb-piece lb-5" points="115,100 160,100 160,55" />
        </g>
      </g>
      <g className="lb-drop lb-drop-end">
        <rect className="lb-piece lb-stop" x={170} y={80} width={20} height={20} />
      </g>
    </svg>
  );
}
