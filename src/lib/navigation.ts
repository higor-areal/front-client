/**
 * Native rollback back navigation with a guaranteed fallback.
 *
 * Calls `window.history.back()` when a history stack exists, and automatically
 * falls back to `fallbackHref` if the browser stays on the same URL (e.g. after
 * F5 on a direct entry, `window.location.replace`, or an unusable history slot).
 */

export interface RouterLike {
  push: (href: string) => void;
}

export const BACK_FALLBACK_DELAY_MS = 220;

export function navigateBack(
  router: RouterLike,
  fallbackHref?: string,
  fallbackDelayMs = BACK_FALLBACK_DELAY_MS,
): void {
  if (typeof window === "undefined") return;

  if (window.history.length <= 1) {
    if (fallbackHref) router.push(fallbackHref);
    return;
  }

  if (!fallbackHref) {
    window.history.back();
    return;
  }

  const beforeHref = window.location.href;
  let settled = false;
  let timer: number | undefined;

  const cleanup = () => {
    settled = true;
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
    window.removeEventListener("popstate", onPopState);
    window.removeEventListener("pagehide", cleanup);
  };

  const onPopState = () => {
    if (window.location.href !== beforeHref) {
      cleanup();
    }
  };

  window.addEventListener("popstate", onPopState);
  window.addEventListener("pagehide", cleanup, { once: true });

  window.history.back();

  timer = window.setTimeout(() => {
    if (settled) return;
    cleanup();
    if (window.location.href === beforeHref) {
      router.push(fallbackHref);
    }
  }, fallbackDelayMs);
}
