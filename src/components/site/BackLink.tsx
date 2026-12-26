"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { ArrowLeftIcon } from "@/components/Icons";
import styles from "./SiteShell.module.css";

/**
 * "Voltar": returns to the previous page of this site when there is one,
 * otherwise goes to `fallbackHref` (e.g. a page opened from a shared link).
 */
export function BackLink({
  fallbackHref,
  label = "Voltar",
}: {
  fallbackHref: string;
  label?: string;
}) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    let sameSite = false;
    try {
      sameSite =
        document.referrer !== "" &&
        new URL(document.referrer).origin === window.location.origin;
    } catch {
      sameSite = false;
    }
    if (sameSite && window.history.length > 1) {
      e.preventDefault();
      window.history.back();
    }
  };

  return (
    <Link href={fallbackHref} className={styles.back} onClick={onClick}>
      <ArrowLeftIcon width={18} height={18} />
      {label}
    </Link>
  );
}
