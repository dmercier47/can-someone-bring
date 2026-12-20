/** Cookie holding where a host was headed before signing in (e.g. "/new"). */
export const NEXT_COOKIE = "csb_next";

/** Where a party planned before sign-in gets saved. */
export const FINISH_PATH = "/new/finish";

/**
 * Only allow same-site paths, never another website. Parsed the way a browser would, because
 * "/\evil.com" and "/<tab>/evil.com" look like paths but open evil.com.
 */
export function safeNext(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  try {
    const url = new URL(next, "http://same.site");
    const path = url.pathname + url.search;
    return url.origin === "http://same.site" && !path.startsWith("//") ? path : fallback;
  } catch {
    return fallback;
  }
}
