"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckCircleIcon,
  CloseIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  SpinnerIcon,
} from "@/components/Icons";
import { buildFlowHref } from "@/lib/auth-flow";
import {
  getCachedSessionStatus,
  isAuthLive,
  preloadSession,
  subscribeSessionStatus,
  type SessionStatus,
} from "@/lib/customer-auth";
import {
  formatBRL,
  formatDateShort,
  getDemoTicketCatalog,
  WRISTBAND_COLORS,
  type TicketBatch,
  type WristbandColor,
} from "@/lib/event-api";
import { isCheckoutPreview, SALES_NOT_OPEN_MESSAGE } from "@/lib/checkout-api";
import { pop, shake } from "@/lib/feedback";
import styles from "./TicketLauncher.module.css";

const SELECTION_KEY = "il_ticket_selection_v1";
const DEFAULT_CATEGORY = "Ingressos";
const CLOSE_FALLBACK_MS = 400;

interface StoredSelection {
  slug: string;
  items: { batchId: string; qty: number }[];
}

interface TicketLauncherProps {
  slug: string;
  eventName: string;
  scheduleLabel: string;
  isExample: boolean;
  /** Tickets that came with the event; without them the example catalog loads. */
  tickets?: TicketBatch[];
  /** Element id where the actions are mirrored on desktop (summary card). */
  actionsSlotId?: string;
}

type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; batches: TicketBatch[] }
  | { status: "error"; message: string };

type Toast = { id: number; message: string; tone: "success" | "error" };

function readSelection(slug: string): Record<string, number> {
  try {
    const raw = window.sessionStorage.getItem(SELECTION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredSelection;
    if (parsed.slug !== slug || !Array.isArray(parsed.items)) return {};
    return Object.fromEntries(
      parsed.items
        .filter((i) => typeof i.batchId === "string" && Number.isInteger(i.qty))
        .map((i) => [i.batchId, i.qty]),
    );
  } catch {
    return {};
  }
}

function writeSelection(selection: StoredSelection) {
  try {
    window.sessionStorage.setItem(SELECTION_KEY, JSON.stringify(selection));
  } catch {
    // Storage may be unavailable in restricted browsing modes
  }
}

function groupBatches(batches: TicketBatch[]) {
  const groups = new Map<string, TicketBatch[]>();
  for (const batch of batches) {
    const key = batch.category?.trim() || DEFAULT_CATEGORY;
    const list = groups.get(key) ?? [];
    list.push(batch);
    groups.set(key, list);
  }
  return Array.from(groups, ([name, items]) => ({ name, items }));
}

function wristbandFor(batch: TicketBatch, index: number): WristbandColor {
  if (batch.color && WRISTBAND_COLORS.includes(batch.color)) return batch.color;
  return WRISTBAND_COLORS[index % WRISTBAND_COLORS.length];
}

function unavailableLabel(batch: TicketBatch): string {
  switch (batch.status) {
    case "sold_out":
      return "Esgotado";
    case "upcoming":
      return batch.salesStartAt
        ? `Abre em ${formatDateShort(batch.salesStartAt)}`
        : "Em breve";
    default:
      return "Encerrado";
  }
}

function unavailableReason(batch: TicketBatch): string {
  switch (batch.status) {
    case "sold_out":
      return `${batch.ticketName} esgotou`;
    case "upcoming":
      return batch.salesStartAt
        ? `Esse lote abre em ${formatDateShort(batch.salesStartAt)}`
        : "Esse lote ainda não abriu";
    default:
      return "As vendas desse lote foram encerradas";
  }
}

export function TicketLauncher({
  slug,
  eventName,
  scheduleLabel,
  isExample,
  tickets,
  actionsSlotId,
}: TicketLauncherProps) {
  const router = useRouter();
  const catalogOnly = !isExample && isCheckoutPreview;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const loadingRef = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);

  const [load, setLoad] = useState<LoadState>({ status: "idle" });
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>(() =>
    getCachedSessionStatus(),
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (actionsSlotId) setActionsSlot(document.getElementById(actionsSlotId));
  }, [actionsSlotId]);

  useEffect(() => {
    if (!isAuthLive) return;
    const unsubscribe = subscribeSessionStatus(setSessionStatus);
    void preloadSession();
    return unsubscribe;
  }, []);

  const showToast = useCallback(
    (message: string, tone: Toast["tone"] = "success") => {
      setToast({ id: Date.now(), message, tone });
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 2600);
    },
    [],
  );

  useEffect(
    () => () => {
      window.clearTimeout(toastTimer.current);
      window.clearTimeout(closeTimer.current);
    },
    [],
  );

  const fetchCatalog = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoad({ status: "loading" });
    try {
      const loaded = tickets ?? (await getDemoTicketCatalog(slug)).batches;
      const stored = catalogOnly ? {} : readSelection(slug);
      const restored: Record<string, number> = {};
      for (const batch of loaded) {
        const qty = stored[batch.id];
        if (batch.status === "available" && qty > 0) {
          restored[batch.id] = Math.min(qty, batch.maxPerOrder);
        }
      }
      setQuantities(restored);
      setLoad({ status: "ready", batches: loaded });
    } catch (err) {
      setLoad({
        status: "error",
        message:
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os ingressos agora.",
      });
    } finally {
      loadingRef.current = false;
    }
  }, [slug, tickets, catalogOnly]);

  const prefetch = useCallback(() => {
    if (load.status === "idle") void fetchCatalog();
  }, [load.status, fetchCatalog]);

  const openSheet = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    window.clearTimeout(closeTimer.current);
    setClosing(false);
    setToast(null);
    dialog.showModal();
    setOpen(true);
    titleRef.current?.focus({ preventScroll: true });
    if (load.status === "idle" || load.status === "error") void fetchCatalog();
    if (catalogOnly) return;
    // Warm up the exact next screen so "Continuar" switches instantly.
    if (isAuthLive) {
      const cached = getCachedSessionStatus();
      if (cached === "authenticated") {
        router.prefetch("/checkout");
      } else {
        router.prefetch("/entrar");
        if (cached === "unknown") {
          void preloadSession().then((loggedIn) => {
            if (loggedIn) router.prefetch("/checkout");
          });
        }
      }
    } else {
      router.prefetch("/entrar");
    }
  }, [load.status, fetchCatalog, router, catalogOnly]);

  const finishClose = useCallback(() => {
    window.clearTimeout(closeTimer.current);
    dialogRef.current?.close();
    setClosing(false);
    setOpen(false);
  }, []);

  /** Slide the sheet away, then close the dialog. */
  const requestClose = useCallback(() => {
    if (!dialogRef.current?.open || closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(finishClose, CLOSE_FALLBACK_MS);
  }, [closing, finishClose]);

  const batches = load.status === "ready" ? load.batches : [];
  const groups = useMemo(() => groupBatches(batches), [batches]);
  const colorIndex = useMemo(
    () => new Map(batches.map((b, i) => [b.id, i])),
    [batches],
  );

  const summary = useMemo(() => {
    let qty = 0;
    let totalCents = 0;
    for (const batch of batches) {
      const q = quantities[batch.id] ?? 0;
      qty += q;
      totalCents += q * (batch.priceCents + batch.feeCents);
    }
    return { qty, totalCents };
  }, [batches, quantities]);

  const findInSheet = (selector: string) =>
    dialogRef.current?.querySelector(selector) ?? null;

  const changeQty = (batch: TicketBatch, delta: number) => {
    const current = quantities[batch.id] ?? 0;
    const next = current + delta;
    const stepper = findInSheet(`[data-batch="${batch.id}"] [data-stepper]`);

    if (next < 0) {
      shake(stepper);
      return;
    }
    if (next > batch.maxPerOrder) {
      shake(stepper);
      showToast(
        `Máximo de ${batch.maxPerOrder} ${batch.ticketName} por pedido`,
        "error",
      );
      return;
    }

    setQuantities((prev) => {
      const updated = { ...prev, [batch.id]: next };
      if (next === 0) delete updated[batch.id];
      return updated;
    });
    pop(findInSheet(`[data-batch="${batch.id}"] [data-qty]`));
    pop(findInSheet("[data-total]"));
  };

  const handleUnavailable = (batch: TicketBatch) => {
    shake(findInSheet(`[data-batch="${batch.id}"] [data-status]`));
    showToast(unavailableReason(batch), "error");
  };

  const handleContinue = async () => {
    if (navigating) return;
    if (summary.qty === 0) {
      shake(continueRef.current);
      showToast("Escolha pelo menos 1 ingresso para continuar", "error");
      return;
    }
    if (catalogOnly) {
      shake(continueRef.current);
      showToast(SALES_NOT_OPEN_MESSAGE, "error");
      return;
    }
    const items = Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([batchId, qty]) => ({ batchId, qty }));
    writeSelection({ slug, items });

    const itemsParam = items.map((i) => `${i.batchId}:${i.qty}`).join(",");
    const checkoutPath = `/checkout?event=${encodeURIComponent(slug)}&itens=${encodeURIComponent(itemsParam)}`;
    setNavigating(true);

    if (isAuthLive) {
      const cached = getCachedSessionStatus();
      const loggedIn =
        cached === "authenticated"
          ? true
          : cached === "unauthenticated"
            ? false
            : await preloadSession();
      if (loggedIn) {
        router.push(checkoutPath);
        return;
      }
    }

    router.push(
      buildFlowHref("/entrar", {
        event: slug,
        tickets: String(summary.qty),
        total: formatBRL(summary.totalCents),
        redirect: checkoutPath,
      }),
    );
  };

  const handleShare = async (button: HTMLButtonElement | null) => {
    const url = window.location.href.split("#")[0];
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: eventName,
          text: `${eventName} · ${scheduleLabel}`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      pop(button);
      showToast("Link do evento copiado");
    } catch {
      shake(button);
      showToast("Não foi possível copiar o link", "error");
    }
  };

  const toastNode = toast && (
    <span
      key={toast.id}
      className={[
        styles.toastInner,
        toast.tone === "error" ? styles.toastError : styles.toastSuccess,
      ].join(" ")}
    >
      {toast.tone === "error" ? (
        <AlertCircleIcon width={16} height={16} />
      ) : (
        <CheckCircleIcon width={16} height={16} />
      )}
      {toast.message}
    </span>
  );

  let cardIndex = 0;

  const actionButtons = (
    <>
      <button
        type="button"
        className={styles.shareBtn}
        onClick={(e) => void handleShare(e.currentTarget)}
        aria-label="Compartilhar evento"
      >
        <ShareIcon />
      </button>
      <button
        type="button"
        className={styles.barCta}
        onClick={openSheet}
        onPointerEnter={prefetch}
        onFocus={prefetch}
        onTouchStart={prefetch}
        aria-haspopup="dialog"
      >
        {catalogOnly ? "Consultar ingressos" : "Escolher ingressos"}
      </button>
    </>
  );

  return (
    <>
      <div className={styles.bar}>
        <div className={styles.barInner}>{actionButtons}</div>
      </div>

      {actionsSlot && createPortal(actionButtons, actionsSlot)}

      <div className={styles.toast} role="status" aria-live="polite">
        {!open && toastNode}
      </div>

      <dialog
        ref={dialogRef}
        className={[styles.sheet, closing ? styles.sheetClosing : ""]
          .filter(Boolean)
          .join(" ")}
        aria-labelledby="ingressos-titulo"
        onCancel={(e) => {
          e.preventDefault();
          requestClose();
        }}
        onClose={() => setOpen(false)}
        onClick={(e: MouseEvent<HTMLDialogElement>) => {
          if (e.target === e.currentTarget) requestClose();
        }}
      >
        <div
          ref={panelRef}
          className={styles.sheetPanel}
          onAnimationEnd={(e) => {
            if (closing && e.target === panelRef.current) finishClose();
          }}
        >
          <span className={styles.grabber} aria-hidden="true" />
          <header className={styles.sheetHead}>
            <h2
              id="ingressos-titulo"
              ref={titleRef}
              tabIndex={-1}
              className={styles.sheetTitle}
            >
              Ingressos
              {isExample && <span className={styles.exampleTag}>Exemplo</span>}
            </h2>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={requestClose}
              aria-label="Fechar"
            >
              <CloseIcon />
            </button>
          </header>

          <div className={styles.sheetBody} aria-busy={load.status === "loading"}>
            {(load.status === "loading" || load.status === "idle") && (
              <div className={styles.skeletonList} aria-label="Carregando lotes">
                {[0, 1, 2].map((i) => (
                  <div key={i} className={styles.skeletonCard}>
                    <span className={styles.skeletonThumb} />
                    <span className={styles.skeletonLines}>
                      <span className={styles.skeletonLineWide} />
                      <span className={styles.skeletonLine} />
                    </span>
                  </div>
                ))}
              </div>
            )}

            {load.status === "error" && (
              <div className={`${styles.errorBox} il-shake`} role="alert">
                <AlertCircleIcon className={styles.errorIcon} />
                <div className={styles.errorText}>
                  <p>{load.message}</p>
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onClick={() => void fetchCatalog()}
                  >
                    Tentar novamente
                  </button>
                </div>
              </div>
            )}

            {load.status === "ready" && batches.length === 0 && (
              <p className={styles.emptyText}>
                Nenhum lote à venda no momento.
              </p>
            )}

            {load.status === "ready" &&
              groups.map((group) => (
                <section key={group.name} className={styles.group}>
                  <h3 className={styles.groupTitle}>{group.name}</h3>
                  <ul className={styles.batchList}>
                    {group.items.map((batch) => {
                      const qty = quantities[batch.id] ?? 0;
                      const available = batch.status === "available";
                      const label = [batch.ticketName, batch.batchLabel]
                        .filter(Boolean)
                        .join(", ");
                      const color = wristbandFor(
                        batch,
                        colorIndex.get(batch.id) ?? 0,
                      );
                      const delay = `${Math.min(cardIndex++, 8) * 45}ms`;
                      return (
                        <li
                          key={batch.id}
                          data-batch={batch.id}
                          style={{ animationDelay: delay }}
                          className={[
                            styles.card,
                            !available ? styles.cardOff : "",
                            qty > 0 ? styles.cardSelected : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={
                            available ? undefined : () => handleUnavailable(batch)
                          }
                        >
                          <div className={styles.cardHead}>
                            <img
                              src={`/assets/ingressos/ingresso-${color}.svg`}
                              alt=""
                              width={40}
                              height={40}
                              className={styles.wristband}
                            />
                            <div className={styles.cardTitleBlock}>
                              <span className={styles.cardTitle}>
                                {batch.ticketName}
                              </span>
                              {batch.subtitle && (
                                <span className={styles.cardSub}>
                                  {batch.subtitle}
                                </span>
                              )}
                            </div>
                            <span className={styles.price}>
                              {/* Sold-out tickets come from the API without a price. */}
                              {batch.priceCents > 0 || available
                                ? formatBRL(batch.priceCents + batch.feeCents)
                                : null}
                            </span>
                          </div>

                          {batch.perks && batch.perks.length > 0 && available && (
                            <p className={styles.perks}>
                              {batch.perks.join(" · ")}
                            </p>
                          )}

                          {(!catalogOnly || !available) && (
                            <div className={styles.cardFoot}>
                              <span className={styles.cardMeta}>
                                {!batch.batchLabel ||
                                /^lote\b/i.test(batch.batchLabel)
                                  ? batch.batchLabel
                                  : `Lote: ${batch.batchLabel}`}
                              </span>

                              {available ? (
                                <div
                                  className={styles.stepper}
                                  role="group"
                                  aria-label={`Quantidade de ${label}`}
                                  data-stepper
                                >
                                  <button
                                    type="button"
                                    className={[
                                      styles.stepBtn,
                                      qty === 0 ? styles.stepBtnIdle : "",
                                    ]
                                      .filter(Boolean)
                                      .join(" ")}
                                    onClick={() => changeQty(batch, -1)}
                                    aria-label={`Remover um ingresso ${label}`}
                                  >
                                    <MinusIcon width={18} height={18} />
                                  </button>
                                  <output
                                    className={styles.stepQty}
                                    aria-live="polite"
                                    data-qty
                                  >
                                    {qty}
                                  </output>
                                  <button
                                    type="button"
                                    className={`${styles.stepBtn} ${styles.stepBtnAdd}`}
                                    onClick={() => changeQty(batch, 1)}
                                    aria-label={`Adicionar um ingresso ${label}`}
                                  >
                                    <PlusIcon width={18} height={18} />
                                  </button>
                                </div>
                              ) : (
                                <span className={styles.statusTag} data-status>
                                  {unavailableLabel(batch)}
                                </span>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
          </div>

          <div className={styles.sheetToast} role="status" aria-live="polite">
            {open && toastNode}
          </div>

          <footer className={styles.sheetFoot}>
            {catalogOnly ? (
              <p className={styles.summaryCount}>{SALES_NOT_OPEN_MESSAGE}</p>
            ) : (
              <>
                <div className={styles.summary}>
                  <span className={styles.summaryCount}>
                    {summary.qty === 0
                      ? "Nenhum ingresso"
                      : summary.qty === 1
                        ? "1 ingresso"
                        : `${summary.qty} ingressos`}
                    <span className={styles.summaryNote}> · taxas inclusas</span>
                  </span>
                  <span className={styles.summaryTotal} data-total>
                    {formatBRL(summary.totalCents)}
                  </span>
                </div>
                <button
                  ref={continueRef}
                  type="button"
                  className={[
                    styles.continueBtn,
                    summary.qty === 0 ? styles.continueIdle : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => void handleContinue()}
                  aria-disabled={summary.qty === 0 || navigating}
                >
                  {navigating ? (
                    <>
                      <SpinnerIcon className={styles.spin} />
                      {isAuthLive && sessionStatus === "authenticated"
                        ? "Indo para o pagamento…"
                        : "Continuando…"}
                    </>
                  ) : (
                    "Continuar"
                  )}
                </button>
              </>
            )}
          </footer>
        </div>
      </dialog>
    </>
  );
}
