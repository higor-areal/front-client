"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  MinusIcon,
  PlusIcon,
  ShareIcon,
  SpinnerIcon,
} from "@/components/Icons";
import { buildFlowHref } from "@/lib/auth-flow";
import {
  formatBRL,
  formatDateShort,
  getTicketCatalog,
  WRISTBAND_COLORS,
  type TicketBatch,
  type WristbandColor,
} from "@/lib/event-api";
import styles from "./TicketLauncher.module.css";

const SELECTION_KEY = "il_ticket_selection_v1";
const DEFAULT_CATEGORY = "Ingressos";

interface StoredSelection {
  slug: string;
  items: { batchId: string; qty: number }[];
}

interface TicketLauncherProps {
  slug: string;
  eventName: string;
  scheduleLabel: string;
  isExample: boolean;
}

type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; batches: TicketBatch[] }
  | { status: "error"; message: string };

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

/** Groups by category; "Promoções"-style sections keep API order. */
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

function statusTag(batch: TicketBatch): string | null {
  switch (batch.status) {
    case "sold_out":
      return "Esgotado";
    case "upcoming":
      return batch.salesStartAt
        ? `Abre em ${formatDateShort(batch.salesStartAt)}`
        : "Em breve";
    case "closed":
      return "Encerrado";
    default:
      return null;
  }
}

export function TicketLauncher({
  slug,
  eventName,
  scheduleLabel,
  isExample,
}: TicketLauncherProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const loadingRef = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const [load, setLoad] = useState<LoadState>({ status: "idle" });
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [navigating, setNavigating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoad({ status: "loading" });
    try {
      const catalog = await getTicketCatalog(slug);
      const stored = readSelection(slug);
      const restored: Record<string, number> = {};
      for (const batch of catalog.batches) {
        const qty = stored[batch.id];
        if (batch.status === "available" && qty > 0) {
          restored[batch.id] = Math.min(qty, batch.maxPerOrder);
        }
      }
      setQuantities(restored);
      setLoad({ status: "ready", batches: catalog.batches });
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
  }, [slug]);

  const prefetch = useCallback(() => {
    if (load.status === "idle") void fetchCatalog();
  }, [load.status, fetchCatalog]);

  const openSheet = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Land focus on the title (not the close button) so the sheet opens
    // without a stray focus ring; Tab still reaches every control.
    titleRef.current?.focus({ preventScroll: true });
    if (load.status === "idle" || load.status === "error") void fetchCatalog();
  }, [load.status, fetchCatalog]);

  const closeSheet = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  };

  const handleShare = async () => {
    const url = window.location.href.split("#")[0];
    const shareData = { title: eventName, text: `${eventName} · ${scheduleLabel}`, url };
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link do evento copiado");
    } catch {
      showToast("Não foi possível copiar o link");
    }
  };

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

  const changeQty = (batch: TicketBatch, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(
        0,
        Math.min(batch.maxPerOrder, (prev[batch.id] ?? 0) + delta),
      );
      const updated = { ...prev, [batch.id]: next };
      if (next === 0) delete updated[batch.id];
      return updated;
    });
  };

  const handleContinue = () => {
    if (summary.qty === 0) return;
    const items = Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([batchId, qty]) => ({ batchId, qty }));
    writeSelection({ slug, items });

    const itemsParam = items.map((i) => `${i.batchId}:${i.qty}`).join(",");
    const checkoutPath = `/checkout?event=${encodeURIComponent(slug)}&itens=${encodeURIComponent(itemsParam)}`;
    setNavigating(true);
    router.push(
      buildFlowHref("/entrar", {
        event: slug,
        tickets: String(summary.qty),
        total: formatBRL(summary.totalCents),
        redirect: checkoutPath,
      }),
    );
  };

  return (
    <>
      <div className={styles.bar}>
        <div className={styles.barInner}>
          <button
            type="button"
            className={styles.shareBtn}
            onClick={() => void handleShare()}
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
            Escolher ingressos
          </button>
        </div>
      </div>

      <div className={styles.toast} role="status" aria-live="polite">
        {toast && <span className={styles.toastInner}>{toast}</span>}
      </div>

      <dialog
        ref={dialogRef}
        className={styles.sheet}
        aria-labelledby="ingressos-titulo"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeSheet();
        }}
      >
        <div className={styles.sheetPanel}>
          <span className={styles.grabber} aria-hidden="true" />
          <header className={styles.sheetHead}>
            <div className={styles.sheetHeadText}>
              <h2
                id="ingressos-titulo"
                ref={titleRef}
                tabIndex={-1}
                className={styles.sheetTitle}
              >
                Escolha seus ingressos
              </h2>
              <p className={styles.sheetSub}>
                {eventName} · {scheduleLabel}
              </p>
            </div>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={closeSheet}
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
              <div className={styles.errorBox} role="alert">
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
                Nenhum lote à venda no momento. Volte mais tarde ou siga o
                produtor para saber quando abrir.
              </p>
            )}

            {load.status === "ready" &&
              groups.map((group) => (
                <section key={group.name} className={styles.group}>
                  <h3 className={styles.groupTitle}>{group.name}</h3>
                  <ul className={styles.batchList}>
                    {group.items.map((batch) => {
                      const qty = quantities[batch.id] ?? 0;
                      const tag = statusTag(batch);
                      const available = batch.status === "available";
                      const label = `${batch.ticketName}, ${batch.batchLabel}`;
                      const color = wristbandFor(
                        batch,
                        colorIndex.get(batch.id) ?? 0,
                      );
                      return (
                        <li
                          key={batch.id}
                          className={[
                            styles.card,
                            !available ? styles.cardOff : "",
                            qty > 0 ? styles.cardSelected : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        >
                          <div className={styles.cardHead}>
                            <img
                              src={`/assets/ingressos/ingresso-${color}.svg`}
                              alt=""
                              width={44}
                              height={44}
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
                              {formatBRL(batch.priceCents)}
                            </span>
                          </div>

                          {batch.description && (
                            <p className={styles.cardDesc}>
                              {batch.description}
                            </p>
                          )}

                          {batch.perks && batch.perks.length > 0 && (
                            <ul className={styles.perks}>
                              {batch.perks.map((perk) => (
                                <li key={perk} className={styles.perk}>
                                  <CheckIcon className={styles.perkIcon} />
                                  {perk}
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className={styles.cardFoot}>
                            <div className={styles.cardMeta}>
                              <span>Lote: {batch.batchLabel}</span>
                              {batch.feeCents > 0 && available && (
                                <span className={styles.fee}>
                                  + {formatBRL(batch.feeCents)} de taxa
                                </span>
                              )}
                            </div>

                            {available ? (
                              <div
                                className={styles.stepper}
                                role="group"
                                aria-label={`Quantidade de ${label}`}
                              >
                                <button
                                  type="button"
                                  className={styles.stepBtn}
                                  onClick={() => changeQty(batch, -1)}
                                  disabled={qty === 0}
                                  aria-label={`Remover um ingresso ${label}`}
                                >
                                  <MinusIcon width={18} height={18} />
                                </button>
                                <output
                                  className={styles.stepQty}
                                  aria-live="polite"
                                >
                                  {qty}
                                </output>
                                <button
                                  type="button"
                                  className={`${styles.stepBtn} ${styles.stepBtnAdd}`}
                                  onClick={() => changeQty(batch, 1)}
                                  disabled={qty >= batch.maxPerOrder}
                                  aria-label={`Adicionar um ingresso ${label}`}
                                >
                                  <PlusIcon width={18} height={18} />
                                </button>
                              </div>
                            ) : (
                              <span className={styles.statusTag}>{tag}</span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
          </div>

          <footer className={styles.sheetFoot}>
            {isExample && (
              <p className={styles.exampleNote}>
                Valores de exemplo — nenhuma cobrança é feita no modo de
                demonstração.
              </p>
            )}
            <div className={styles.summary}>
              <span className={styles.summaryCount}>
                {summary.qty === 0
                  ? "Nenhum ingresso selecionado"
                  : summary.qty === 1
                    ? "1 ingresso · taxas inclusas"
                    : `${summary.qty} ingressos · taxas inclusas`}
              </span>
              <span className={styles.summaryTotal}>
                {formatBRL(summary.totalCents)}
              </span>
            </div>
            <button
              type="button"
              className={styles.continueBtn}
              onClick={handleContinue}
              disabled={summary.qty === 0 || navigating}
            >
              {navigating && <SpinnerIcon className={styles.spin} />}
              Continuar
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
