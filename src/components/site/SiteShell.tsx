import Link from "next/link";
import type { ReactNode } from "react";
import { BackLink } from "./BackLink";
import styles from "./SiteShell.module.css";

/**
 * Page frame for account and information pages: top bar with "Voltar" and
 * the brand, then one reading column.
 */
export function SiteShell({
  backHref = "/",
  backLabel,
  skipAuthHistory = false,
  left,
  right,
  width = "default",
  children,
}: {
  backHref?: string | null;
  backLabel?: string;
  skipAuthHistory?: boolean;
  /** Shown on the left when `backHref` is `null`. */
  left?: ReactNode;
  right?: ReactNode;
  /** default 560px; narrow 440px (ticket); wide 720px (reading pages) */
  width?: "default" | "narrow" | "wide";
  children: ReactNode;
}) {
  const widthClass =
    width === "narrow" ? styles.narrow : width === "wide" ? styles.wide : "";
  const brandIcon = <img src="/brand-icon.svg" alt="" width={22} height={22} />;
  return (
    <div className={[styles.page, widthClass].filter(Boolean).join(" ")}>
      <header className={styles.topBar}>
        {backHref !== null ? (
          <BackLink
            fallbackHref={backHref}
            label={backLabel}
            skipAuthHistory={skipAuthHistory}
          />
        ) : (
          left ?? <span />
        )}
        {right ?? (
          backHref !== null ? (
            <Link href={backHref} className={styles.brand} aria-label="Ingresso Livre">
              {brandIcon}
            </Link>
          ) : (
            <span className={styles.brand} aria-hidden="true">
              {brandIcon}
            </span>
          )
        )}
      </header>
      <main className={styles.column}>{children}</main>
    </div>
  );
}
