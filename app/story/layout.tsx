import type { Viewport } from "next";

/** A white page (Kai, 2026-12-13): the browser chrome follows it. */
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#FFFFFF",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
