"use client";

import { useState } from "react";

/**
 * The footer's "Are you an AI agent?" link, as darce.app has it (Kai,
 * 2026-12-16). The first tap does not leave the page: the line turns into
 * "Are you actually an AI agent?". The second tap opens /index.md, the site
 * as plain Markdown. Without JavaScript the link simply goes there.
 *
 * Unlike the other footer links, its chevron always shows (`.agent-link`).
 */
export function AgentLink() {
  const [asked, setAsked] = useState(false);
  return (
    <a
      href="/index.md"
      className="type-footer-link agent-link"
      onClick={(e) => {
        if (asked) return;
        e.preventDefault();
        setAsked(true);
      }}
    >
      <span>
        Are you {asked ? <><em>actually</em> </> : null}an AI agent?
      </span>
    </a>
  );
}
