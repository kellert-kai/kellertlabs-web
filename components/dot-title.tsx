import { WordmarkMount } from "@/components/wordmark-mount";
import { TITLES, type TitleName } from "@/lib/titles";

/**
 * A section title in the KELLERT wordmark's dot style (Kai, 2026-12-09:
 * "all titles ... the same design as the word Kellert"). The real heading is
 * server-rendered and stays in the document and the accessibility tree; the
 * dot canvas (the wordmark's own renderer, lazy) paints over it once ready,
 * and a pointer or a finger scatters its cells the same way.
 */
export function DotTitle({
  name,
  id,
  as: Tag = "h2",
  className = "",
  label,
  bare = false,
}: {
  name: TitleName;
  /** The heading's text as read and indexed; defaults to the baked word. */
  label?: string;
  id?: string;
  as?: "h1" | "h2";
  className?: string;
  /** Inside a frosted panel already: no glass pane of its own (Kai, 2026-12-17). */
  bare?: boolean;
}) {
  return (
    <div
      className={`dot-title ${className}`}
      data-word={TITLES[name].word}
      data-bare={bare ? "" : undefined}
    >
      <Tag id={id} className="dot-title-text type-display-3 text-chalk">
        {label ?? TITLES[name].word}
      </Tag>
      <WordmarkMount title={name} />
    </div>
  );
}
