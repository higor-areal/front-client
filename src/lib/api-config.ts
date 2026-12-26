/**
 * Which parts of the site talk to the customer API.
 *
 * NEXT_PUBLIC_API_BASE_URL  base URL of the customer API.
 * NEXT_PUBLIC_API_FEATURES  comma list of parts already backed by real routes.
 *   events   GET /events/:slug, tickets on sale included (live)
 *   auth     login / signup through the site's own /api/auth routes, which
 *            call the API server-side (CUSTOMER_API_URL) and keep the tokens
 *            in httpOnly cookies
 *   checkout orders and payments          (not in the API yet)
 * Default: "events". A part that is off runs in example mode.
 */

export type ApiFeature = "events" | "auth" | "checkout";

const BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").trim().replace(/\/+$/, "");

const FEATURES = new Set(
  // "||": an unset GitHub variable reaches the build as an empty string.
  (process.env.NEXT_PUBLIC_API_FEATURES || "events")
    .split(",")
    .map((f) => f.trim().toLowerCase())
    .filter(Boolean),
);

/** Base URL for a feature, or "" when that feature runs in example mode. */
export function apiBaseFor(feature: ApiFeature): string {
  return BASE && FEATURES.has(feature) ? BASE : "";
}

/** Whether a part of the site uses real data (independent of the public base URL). */
export function isApiFeatureOn(feature: ApiFeature): boolean {
  return FEATURES.has(feature);
}
