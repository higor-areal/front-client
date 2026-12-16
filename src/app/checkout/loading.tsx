import styles from "@/components/checkout/CheckoutFlow.module.css";

export default function Loading() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Carregando">
      <header className={styles.topBar}>
        <span className={`${styles.skel} ${styles.skelBack}`} />
      </header>
      <main className={styles.column}>
        <span className={`${styles.skel} ${styles.skelTitle}`} />
        <span className={`${styles.skel} ${styles.skelCard}`} />
        <span className={`${styles.skel} ${styles.skelCard}`} />
        <span className={`${styles.skel} ${styles.skelTall}`} />
      </main>
    </div>
  );
}
