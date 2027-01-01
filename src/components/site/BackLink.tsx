"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/Icons";
import { consumePostAuthReturn, hasAuthDone } from "@/lib/auth-flow";
import { notifyNavigationStart } from "@/lib/nav-feedback";
import { navigateBack } from "@/lib/navigation";
import styles from "./SiteShell.module.css";

/**
 * Standard mobile-style back button: rolls back via browser history and
 * automatically falls back to `fallbackHref` if rollback is a no-op.
 * When `skipAuthHistory` is set and the user just completed login/signup,
 * jumps directly back to the saved origin (e.g. the event page) instead of
 * stepping back into the login flow.
 */
export function BackLink({
  fallbackHref,
  label = "Voltar",
  className,
  skipAuthHistory = false,
}: {
  fallbackHref?: string;
  label?: string;
  className?: string;
  skipAuthHistory?: boolean;
}) {
  const router = useRouter();

  const handleBack = () => {
    notifyNavigationStart();
    if (skipAuthHistory && hasAuthDone()) {
      const origin = consumePostAuthReturn() ?? fallbackHref;
      if (origin) {
        router.replace(origin);
        return;
      }
    }
    navigateBack(router, fallbackHref);
  };

  return (
    <button
      type="button"
      className={className ?? styles.back}
      onClick={handleBack}
    >
      <ArrowLeftIcon width={18} height={18} />
      <span>{label}</span>
    </button>
  );
}
