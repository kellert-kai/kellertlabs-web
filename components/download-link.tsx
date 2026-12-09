"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A download link that answers the tap (Kai, 2026-12-09: "make the buttons
 * have all feedback when clicking it"). The press itself is CSS
 * (`.dl-btn:active` in globals.css); this swaps the label for a tick and
 * "Download started" for two seconds, announced to screen readers, and the
 * download goes ahead as a normal link either way.
 */
export function DownloadLink({
  href,
  className = "",
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <a
      href={href}
      download
      data-done={done ? "true" : undefined}
      className={`dl-btn ${className}`}
      onClick={() => {
        setDone(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? (
        <span className="dl-done flex items-center gap-2.5">
          <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="square">
            <path d="M3 8.5 6.5 12 13 4.5" />
          </svg>
          Download started
        </span>
      ) : (
        children
      )}
      <span className="sr-only" aria-live="polite">
        {done ? "Download started" : ""}
      </span>
    </a>
  );
}
