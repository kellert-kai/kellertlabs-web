import type { Viewport } from "next";

import { ShapeFieldMount } from "@/components/shape-field-mount";

/** A white page (Kai, 2026-12-13): the browser chrome follows it. */
export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#FFFFFF",
};

/** The home page's wallpaper on every page (Kai, 2026-12-15). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ShapeFieldMount />
    </>
  );
}
