"use client";

import { useEffect } from "react";

/**
 * Creating a party redirects here from the bottom of a long form, and the browser keeps that scroll
 * position, so the host lands mid-list and misses "Copy sign-up link". Start a new party at the top.
 */
export default function ScrollToTop() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return null;
}
