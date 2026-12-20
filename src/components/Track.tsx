"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";

/**
 * Counts a visit to one step of the hosting flow (Vercel Web Analytics, page views only).
 *
 * This is an allow-list. A page is counted only if it renders <Track>, and only under one of these
 * names. Never add it to a real party page: /s/<slug> is a private link, and /s/<slug>/me carries
 * guests' secret edit codes.
 */
const STEPS = ["/", "/s/demo", "/login", "/login/host", "/new", "/new/list", "/party-created"] as const;
export type Step = (typeof STEPS)[number];

/** Last check before anything leaves the browser: known steps only, and never a query string. */
function onlySteps(event: BeforeSendEvent): BeforeSendEvent | null {
  const { origin, pathname } = new URL(event.url);
  return (STEPS as readonly string[]).includes(pathname) ? { ...event, url: origin + pathname } : null;
}

export default function Track({ step }: { step: Step }) {
  // Passing `route` turns off automatic tracking, so moving on to another page sends nothing by itself.
  return <Analytics route={step} path={step} beforeSend={onlySteps} />;
}
