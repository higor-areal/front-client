import styles from "@/components/site/RouteSkeletons.module.css";

export default function OrdersLoading() {
  return (
    <div className={`${styles.page} ${styles.narrow}`} role="status" aria-busy="true" aria-label="Carregando atividades">
      <div className={styles.bar}>
        <span className={`il-skel ${styles.rSm}`} style={{ width: 74, height: 22 }} />
        <span className={`il-skel ${styles.rMd}`} style={{ width: 34, height: 34 }} />
      </div>
      <div className={styles.col}>
        <div className={styles.centerStack}>
          <span className={`il-skel ${styles.rSm}`} style={{ width: 164, height: 18 }} />
          <span className={`il-skel ${styles.rSm}`} style={{ width: 130, height: 13 }} />
        </div>
        <span className={`il-skel ${styles.rLg}`} style={{ width: "100%", height: 48 }} />
        <div className={styles.stackList}>
          <span className={`il-skel ${styles.stackRow}`} />
          <span className={`il-skel ${styles.stackRow}`} />
          <span className={`il-skel ${styles.stackRow}`} />
          <span className={`il-skel ${styles.stackRow}`} />
        </div>
      </div>
    </div>
  );
}
