import styles from "@/components/site/RouteSkeletons.module.css";

export default function CardsLoading() {
  return (
    <div className={`${styles.page} ${styles.narrow}`} role="status" aria-busy="true" aria-label="Carregando cartões">
      <div className={styles.bar}>
        <span className={`il-skel ${styles.rSm}`} style={{ width: 74, height: 22 }} />
        <span className={`il-skel ${styles.rMd}`} style={{ width: 34, height: 34 }} />
      </div>
      <div className={styles.col}>
        <div className={`il-skel ${styles.isoCard}`} />
        <div className={styles.centerStack}>
          <span className={`il-skel ${styles.rSm}`} style={{ width: 148, height: 18 }} />
          <span className={`il-skel ${styles.rSm}`} style={{ width: 116, height: 13 }} />
        </div>
        <div className={styles.stackList}>
          <span className={`il-skel ${styles.stackRow}`} />
          <span className={`il-skel ${styles.stackRow}`} />
          <span className={`il-skel ${styles.stackRow}`} />
        </div>
      </div>
    </div>
  );
}
