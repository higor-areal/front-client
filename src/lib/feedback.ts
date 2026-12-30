/**
 * Interaction feedback helpers.
 * Rule: every interactive element shows that it was pressed, that it worked,
 * or that it failed. Errors shake (plus a short vibration where supported).
 */

function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      if (navigator.userActivation?.hasBeenActive === false) return;
      navigator.vibrate(pattern);
    }
  } catch {
    // Some browsers throw when vibration is blocked; feedback stays visual.
  }
}

/** Restart the global `il-shake` animation on an element. */
export function shake(el: Element | null | undefined) {
  if (!el) return;
  el.classList.remove("il-shake");
  // Force reflow so the animation restarts on repeated errors.
  void (el as HTMLElement).offsetWidth;
  el.classList.add("il-shake");
  vibrate([30, 40, 30]);
}

/** Short pop used to confirm a change (quantity bump, success state). */
export function pop(el: Element | null | undefined) {
  if (!el) return;
  el.classList.remove("il-pop");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("il-pop");
  vibrate(8);
}
