import styles from "@/components/site/RouteSkeletons.module.css";

export default function EventLoading() {
  return (
    <div className={styles.page} role="status" aria-busy="true" aria-label="Carregando evento">
      <div className={`il-skel ${styles.eventHero}`} />
      <div className={styles.eventBody}>
        <span className={`il-skel ${styles.rMd}`} style={{ width: "74%", height: 28 }} />
        <span className={`il-skel ${styles.rSm}`} style={{ width: "42%", height: 18 }} />
        <div className={styles.eventInfoRow}>
          <span className={`il-skel ${styles.rMd}`} style={{ width: 40, height: 40 }} />
          <div className={styles.profileLines}>
            <span className={`il-skel ${styles.rSm}`} style={{ width: 170, height: 16 }} />
            <span className={`il-skel ${styles.rSm}`} style={{ width: 120, height: 13 }} />
          </div>
        </div>
        <div className={styles.eventInfoRow}>
          <span className={`il-skel ${styles.rMd}`} style={{ width: 40, height: 40 }} />
          <div className={styles.profileLines}>
            <span className={`il-skel ${styles.rSm}`} style={{ width: 150, height: 16 }} />
            <span className={`il-skel ${styles.rSm}`} style={{ width: 200, height: 13 }} />
          </div>
        </div>
        <span className={`il-skel ${styles.rMd}`} style={{ width: "100%", height: 48, marginTop: 8 }} />
      </div>
    </div>
  );
}
