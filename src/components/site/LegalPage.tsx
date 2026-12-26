import Link from "next/link";
import { SiteShell } from "./SiteShell";
import styles from "./Info.module.css";

/**
 * Legal page frame. The official text is not written yet: until the legal
 * team delivers it, the page says so plainly instead of showing invented terms.
 */
export function LegalPage({
  title,
  intro,
  other,
}: {
  title: string;
  intro: string;
  other: { href: string; label: string };
}) {
  return (
    <SiteShell width="wide">
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.meta}>Versão oficial: em elaboração</p>
      <p className={styles.lead}>{intro}</p>

      <div className={styles.pending} role="note">
        <strong>Texto em elaboração</strong>
        A versão oficial será publicada nesta página. Enquanto isso, se tiver qualquer
        dúvida, veja a página de <Link href="/ajuda">Ajuda</Link>.
      </div>

      <nav className={styles.related} aria-label="Outras páginas">
        <Link href={other.href}>{other.label}</Link>
        <Link href="/ajuda">Ajuda</Link>
      </nav>
    </SiteShell>
  );
}
