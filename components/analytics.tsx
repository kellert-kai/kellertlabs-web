"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";

/**
 * Speed Insights. It used to unmount itself while the camera ran, so the
 * page's live count of network requests stayed literally true; the camera
 * left the site on 2026-09-09 and with it the reason for the gate.
 */
export function Analytics() {
  return <SpeedInsights />;
}
