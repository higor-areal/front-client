import styles from "@/components/site/RouteSkeletons.module.css";

export default function PerfilLoading() {
  return (
    <div className={styles.page} role="status" aria-busy="true" aria-label="Carregando perfil">
      <div className={styles.bar}>
        <span className={`il-skel ${styles.rSm}`} style={{ width: 124, height: 22 }} />
        <span className={`il-skel ${styles.rMd}`} style={{ width: 34, height: 34 }} />
      </div>
      <div className={styles.col}>
        <div className={styles.profileHead}>
          <span className={`il-skel ${styles.rXl}`} style={{ width: 52, height: 52 }} />
          <div className={styles.profileLines}>
            <span className={`il-skel ${styles.rSm}`} style={{ width: 150, height: 22 }} />
            <span className={`il-skel ${styles.rSm}`} style={{ width: 112, height: 14 }} />
          </div>
        </div>

        <span className={`il-skel ${styles.rSm}`} style={{ width: 128, height: 18 }} />
        <span className={`il-skel ${styles.rLg}`} style={{ width: "100%", height: 52 }} />

        <div className={styles.eventCard}>
          <span className="il-skel" style={{ width: "100%", height: 138 }} />
          <div className={styles.eventFooter}>
            <span className={`il-skel ${styles.rSm}`} style={{ width: 110, height: 16 }} />
            <span className={`il-skel ${styles.rSm}`} style={{ width: 72, height: 16 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
