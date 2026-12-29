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
  right,
  width = "default",
  children,
}: {
  backHref?: string;
  backLabel?: string;
  skipAuthHistory?: boolean;
  right?: ReactNode;
  /** default 560px; narrow 440px (ticket); wide 720px (reading pages) */
  width?: "default" | "narrow" | "wide";
  children: ReactNode;
}) {
  const widthClass =
    width === "narrow" ? styles.narrow : width === "wide" ? styles.wide : "";
  return (
    <div className={[styles.page, widthClass].filter(Boolean).join(" ")}>
      <header className={styles.topBar}>
        <BackLink
          fallbackHref={backHref}
          label={backLabel}
          skipAuthHistory={skipAuthHistory}
        />
        {right ?? (
          <Link href="/" className={styles.brand} aria-label="Ingresso Livre">
            <img src="/brand-icon.svg" alt="" width={22} height={22} />
          </Link>
        )}
      </header>
      <main className={styles.column}>{children}</main>
    </div>
  );
}
