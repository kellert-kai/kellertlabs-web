"use client";

import { SpeedInsights } from "@vercel/speed-insights/next";
import { useEffect, useState } from "react";

import { subscribe, telemetry } from "@/lib/pose/telemetry";

/**
 * Speed Insights, suspended while the camera is on.
 *
 * The page shows a live counter of network requests made since the camera
 * started, and tells the visitor to check it against their own network panel.
 * That claim has to be literally true, so the one thing on the site capable of
 * sending a beacon is unmounted for the duration rather than filtered out of
 * the count. Filtering would make the number a claim again.
 *
 * It is a few seconds of missing vitals per session, from the small fraction of
 * visitors who turn the camera on. That is a good trade for a number a sceptic
 * can verify.
 */
export function Analytics() {
  const [live, setLive] = useState(() => telemetry.state === "live");

  useEffect(() => subscribe((t) => setLive(t.state === "live")), []);

  if (live) return null;
  return <SpeedInsights />;
}
