"use client";

import { useRouter } from "next/navigation";
import { ArrowLeftIcon } from "@/components/Icons";
import { navigateBack } from "@/lib/navigation";
import styles from "./SiteShell.module.css";

/**
 * Standard mobile-style back button: rolls back via browser history and
 * automatically falls back to `fallbackHref` if `history.back()` is a no-op.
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
