import type { Viewport } from "next";

/** A white page (Kai, 2026-12-13): the browser chrome follows it. */
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#FFFFFF",
};

/**
 * Plain white, no wallpaper (Kai, 2026-12-15: "remove the wallpaper on the
 * legal pages"). The wrapper adds no box (display: contents); its class tells
 * globals.css to draw the footer as the black band on these pages.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="legal-pages contents">{children}</div>;
}
