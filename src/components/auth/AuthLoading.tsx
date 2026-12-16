import shell from "@/components/AuthShell.module.css";
import styles from "./AuthLoading.module.css";

/** Instant placeholder for the login flow while the server renders the step. */
export function AuthLoading() {
  return (
    <div className={shell.page} aria-busy="true" aria-label="Carregando">
      <header className={shell.topBar}>
        <span className={`${styles.block} ${styles.back}`} />
      </header>
      <main className={shell.main}>
        <section className={shell.stack}>
          <div className={shell.headerBlock}>
            <img
              src="/brand-icon.png"
              alt=""
              width={40}
              height={40}
              className={shell.brandIconImg}
            />
          </div>
          <span className={`${styles.block} ${styles.card}`} />
          <span className={`${styles.block} ${styles.title}`} />
          <span className={`${styles.block} ${styles.line}`} />
          <span className={`${styles.block} ${styles.field}`} />
          <span className={`${styles.block} ${styles.button}`} />
        </section>
      </main>
    </div>
  );
}
