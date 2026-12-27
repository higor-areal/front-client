"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/Icons";
import styles from "./SiteShell.module.css";

/**
 * Standard mobile-style back button: always rolls back via browser history
 * when there is a previous entry, only using `fallbackHref` if the page was
 * opened directly with no history stack.
 */
export function BackLink({
  fallbackHref,
  label = "Voltar",
  className,
}: {
  fallbackHref?: string;
  label?: string;
  className?: string;
}) {
  const router = useRouter();

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    if (fallbackHref) {
      router.push(fallbackHref);
    }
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
