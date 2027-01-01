import styles from "@/components/site/RouteSkeletons.module.css";

export default function TicketLoading() {
  return (
    <div className={styles.page} role="status" aria-busy="true" aria-label="Carregando ingresso">
      <div className={styles.ticketShell}>
        <div className={styles.ticketBar}>
          <span className={`il-skel ${styles.pill}`} style={{ width: 36, height: 36 }} />
          <span className={`il-skel ${styles.rSm}`} style={{ width: 112, height: 16 }} />
          <span className={`il-skel ${styles.pill}`} style={{ width: 36, height: 36 }} />
        </div>
        <div className={styles.ticketCenter}>
          <div className={styles.ticketPaper}>
            <div className={styles.ticketHeaderRow}>
              <span className={`il-skel ${styles.rSm}`} style={{ width: 84, height: 20 }} />
              <span className={`il-skel ${styles.rSm}`} style={{ width: 42, height: 14 }} />
            </div>
            <span className={`il-skel ${styles.ticketQr}`} />
            <div className={styles.ticketFoot}>
              <span className={`il-skel ${styles.rSm}`} style={{ width: "82%", height: 18 }} />
              <span className={`il-skel ${styles.rSm}`} style={{ width: "60%", height: 14 }} />
            </div>
          </div>
          <span className={`il-skel ${styles.pill}`} style={{ width: 72, height: 8 }} />
        </div>
        <span className={`il-skel ${styles.rMd}`} style={{ width: "100%", height: 48 }} />
      </div>
    </div>
  );
}
