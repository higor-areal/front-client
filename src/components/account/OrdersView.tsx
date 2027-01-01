"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronRightIcon,
  CloseIcon,
  ReceiptIcon,
} from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import {
  getCachedMe,
  getMe,
  isAccountPreview,
  loginIfExpired,
  logout,
  type Customer,
} from "@/lib/account-api";
import {
  filterOrdersByTab,
  formatActivityTimestamp,
  formatAmountBrl,
  formatAmountPlain,
  getCachedOrderActivities,
  listOrderActivities,
  orderStatusLabels,
  type OrderActivity,
} from "@/lib/account-billing";
import { pop } from "@/lib/feedback";
import { scheduleIdle } from "@/lib/nav-feedback";
import { AccountMenu } from "./AccountMenu";
import styles from "./Orders.module.css";

type FilterTab = "all" | "paid" | "other";

export function OrdersView() {
  const router = useRouter();
  const cachedMe = getCachedMe();
  const cachedOrders = cachedMe ? getCachedOrderActivities() : undefined;

  const [me, setMe] = useState<Customer | null>(() => cachedMe ?? null);
  const [orders, setOrders] = useState<OrderActivity[]>(() => cachedOrders?.items ?? []);
  const [available, setAvailable] = useState<boolean>(() => cachedOrders?.available ?? isAccountPreview);
  const [loading, setLoading] = useState<boolean>(() => !cachedMe || !cachedOrders);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [selected, setSelected] = useState<OrderActivity | null>(null);

  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const customer = getCachedMe() ?? (await getMe());
        if (!active) return;
        setMe(customer);
        const res = await listOrderActivities();
        if (!active) return;
        setOrders(res.items);
        setAvailable(res.available);
        setLoading(false);
      } catch (err) {
        if (!active || loginIfExpired(err, "/perfil/pedidos")) return;
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading) return;
    return scheduleIdle(() => {
      router.prefetch("/perfil");
      router.prefetch("/perfil/cartoes");
    }, 300);
  }, [loading, router]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!selected || !dialog) return;
    closingRef.current = false;
    if (!dialog.open) dialog.showModal();
    closeRef.current?.focus({ preventScroll: true });

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (dialog.isConnected) dialog.dataset.state = "open";
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      delete dialog.dataset.state;
      if (dialog.open) dialog.close();
    };
  }, [selected]);

  async function closeSheet() {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.open || closingRef.current) return;
    closingRef.current = true;
    dialog.dataset.state = "closing";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      await new Promise((resolve) => window.setTimeout(resolve, 135));
    }
    if (dialog.isConnected && dialog.open) dialog.close();
    closingRef.current = false;
    setSelected(null);
  }

  const handleLogout = async () => {
    if (leaving) return;
    setLogoutError(null);
    setLeaving(true);
    try {
      await logout();
      window.location.replace(isAccountPreview ? "/" : "/entrar");
    } catch (err) {
      setLeaving(false);
      setLogoutError(err instanceof Error ? err.message : "Não foi possível sair agora.");
    }
  };

  if (!me && !isAccountPreview && loading) {
    return null;
  }

  const visibleOrders = filterOrdersByTab(orders, filter);

  return (
    <SiteShell
      backHref="/perfil"
      backLabel="Voltar"
      width="narrow"
      right={
        <AccountMenu
          customer={me}
          activeSection="orders"
          leaving={leaving}
          logoutError={logoutError}
          onLogout={handleLogout}
        />
      }
    >
      <header className={styles.header}>
        <h1 className={styles.title}>
          {me?.name ? me.name.toUpperCase() : "ATIVIDADES E PEDIDOS"}
        </h1>
        <p className={styles.subtitle}>
          Pedidos e pagamentos{me?.isExample ? " · Exemplo" : ""}
        </p>
      </header>

      {loading ? (
        <section className={styles.section} role="status" aria-busy="true" aria-label="Carregando atividades">
          <span className={`il-skel ${styles.skelBar}`} />
          <div className={styles.stackList}>
            <span className={`il-skel ${styles.skelRow}`} />
            <span className={`il-skel ${styles.skelRow}`} />
            <span className={`il-skel ${styles.skelRow}`} />
            <span className={`il-skel ${styles.skelRow}`} />
          </div>
        </section>
      ) : !available || orders.length === 0 ? (
        <section className={styles.empty}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <ReceiptIcon width={20} height={20} />
          </span>
          <h2 className={styles.emptyTitle}>Nenhuma atividade por aqui</h2>
          <p className={styles.emptyText}>
            Suas compras de ingressos, pagamentos e estornos vão aparecer aqui assim que o checkout online for liberado.
          </p>
          <Link href="/perfil" className={styles.secondaryBtn}>
            Voltar para Meus ingressos
          </Link>
        </section>
      ) : (
        <section className={styles.section} aria-labelledby="atividades-recentes-titulo">
          <div className={styles.segmented} role="group" aria-label="Filtrar atividades">
            {(
              [
                ["all", "Todos"],
                ["paid", "Pagos"],
                ["other", "Estornos"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                className={[styles.segment, filter === key ? styles.segmentOn : ""].join(" ")}
                onClick={(e) => {
                  if (filter !== key) {
                    setFilter(key);
                    pop(e.currentTarget);
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <h2 id="atividades-recentes-titulo" className={styles.sectionLabel}>
            Atividades recentes
          </h2>

          {visibleOrders.length === 0 ? (
            <div className={styles.emptyFilter}>
              Nenhuma movimentação encontrada neste filtro.
            </div>
          ) : (
            <div className={styles.stackList}>
              {visibleOrders.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={styles.stackRow}
                  onClick={() => setSelected(item)}
                >
                  <span className={styles.rowMain}>
                    <span className={styles.rowTitle}>{item.eventName.toUpperCase()}</span>
                    <span className={styles.rowDate}>
                      {formatActivityTimestamp(item.dateIso)}
                    </span>
                    <span className={styles.rowSub}>
                      <span>{item.paymentLabel}</span>
                      {item.status !== "paid" && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={[
                              styles.statusText,
                              item.status === "pending" ? styles.statusPending : "",
                              item.status === "cancelled" ? styles.statusError : "",
                            ].filter(Boolean).join(" ")}
                          >
                            {orderStatusLabels[item.status]}
                          </span>
                        </>
                      )}
                    </span>
                  </span>

                  <span
                    className={[
                      styles.rowAmount,
                      item.status === "refunded" || item.status === "cancelled"
                        ? styles.rowAmountMuted
                        : "",
                    ].filter(Boolean).join(" ")}
                  >
                    {formatAmountPlain(item.amountCents)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {selected && (
        <dialog
          ref={dialogRef}
          className={styles.sheet}
          aria-labelledby="detalhe-pedido-titulo"
          onCancel={(e) => {
            e.preventDefault();
            void closeSheet();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) void closeSheet();
          }}
        >
          <div className={styles.sheetPaper}>
            <header className={styles.sheetHeader}>
              <h2 id="detalhe-pedido-titulo" className={styles.sheetTitle}>
                Detalhes do pedido
              </h2>
              <button
                ref={closeRef}
                type="button"
                className={styles.sheetClose}
                aria-label="Fechar"
                onClick={() => void closeSheet()}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </header>

            <div className={styles.sheetBody}>
              <div className={styles.sheetHero}>
                <p className={styles.sheetEvent}>{selected.eventName}</p>
                <p className={styles.sheetTotal}>{formatAmountBrl(selected.amountCents)}</p>
              </div>

              <dl className={styles.facts}>
                <div>
                  <dt>Situação</dt>
                  <dd
                    className={[
                      selected.status === "paid" ? styles.statusSuccess : "",
                      selected.status === "pending" ? styles.statusPending : "",
                      selected.status === "cancelled" ? styles.statusError : "",
                    ].filter(Boolean).join(" ")}
                  >
                    {orderStatusLabels[selected.status]}
                  </dd>
                </div>
                <div>
                  <dt>Pedido</dt>
                  <dd>{selected.orderCode}</dd>
                </div>
                <div>
                  <dt>Data (Brasília)</dt>
                  <dd>{formatActivityTimestamp(selected.dateIso)}</dd>
                </div>
                <div>
                  <dt>Pagamento</dt>
                  <dd>{selected.paymentLabel}</dd>
                </div>
                <div className={styles.factWide}>
                  <dt>Itens</dt>
                  <dd>{selected.itemsSummary}</dd>
                </div>
              </dl>

              <div className={styles.sheetActions}>
                <Link
                  href="/perfil"
                  className={styles.sheetAction}
                  onClick={() => setSelected(null)}
                >
                  <span>Ver meus ingressos</span>
                  <ChevronRightIcon width={16} height={16} />
                </Link>
                {selected.eventSlug && (
                  <Link
                    href={`/evento/${encodeURIComponent(selected.eventSlug)}`}
                    className={styles.sheetAction}
                    onClick={() => setSelected(null)}
                  >
                    <span>Ver página do evento</span>
                    <ChevronRightIcon width={16} height={16} />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </dialog>
      )}
    </SiteShell>
  );
}
