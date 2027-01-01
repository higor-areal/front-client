"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent,
} from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  ContactlessIcon,
  PlusIcon,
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
  addPreviewCard,
  formatActivityTimestamp,
  formatAmountPlain,
  formatShortDayMonth,
  getCachedOrderActivities,
  getCachedSavedCards,
  listOrderActivities,
  listSavedCards,
  removePreviewCard,
  setDefaultPreviewCard,
  type OrderActivity,
  type SavedCard,
} from "@/lib/account-billing";
import {
  cardBrand,
  formatCardNumber,
  formatExpiry,
  isValidCardNumber,
  isValidExpiry,
  onlyDigits,
} from "@/lib/checkout-api";
import { pop, shake } from "@/lib/feedback";
import { AccountMenu } from "./AccountMenu";
import styles from "./Cards.module.css";

function OrbitalArtwork({ ghost = false }: { ghost?: boolean }) {
  const uid = useId();
  const sphereId = `${uid}-sphere`;
  const ringId = `${uid}-ring`;
  return (
    <svg
      viewBox="0 0 240 220"
      className={[styles.orbitSvg, ghost ? styles.orbitGhost : ""].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={sphereId} cx="38%" cy="32%" r="64%">
          <stop offset="0%" stopColor="#e4e4e7" stopOpacity="0.88" />
          <stop offset="46%" stopColor="#52525b" stopOpacity="0.72" />
          <stop offset="82%" stopColor="#18181b" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#09090b" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fafafa" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#a1a1aa" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#fafafa" stopOpacity="0.34" />
        </linearGradient>
      </defs>
      <g transform="rotate(-32 120 110)">
        <ellipse
          cx="120"
          cy="110"
          rx="102"
          ry="28"
          fill="none"
          stroke={`url(#${ringId})`}
          strokeWidth="12"
          opacity="0.35"
        />
        <ellipse
          cx="120"
          cy="110"
          rx="86"
          ry="21"
          fill="none"
          stroke={`url(#${ringId})`}
          strokeWidth="1.5"
          opacity="0.65"
        />
      </g>
      <circle cx="120" cy="110" r="46" fill={`url(#${sphereId})`} />
      <circle
        cx="120"
        cy="110"
        r="46"
        fill="none"
        stroke="rgba(250, 250, 250, 0.14)"
        strokeWidth="1"
      />
      <g transform="rotate(-32 120 110)">
        <path
          d="M 22 110 A 98 26 0 0 0 218 110"
          fill="none"
          stroke={`url(#${ringId})`}
          strokeWidth="8"
          opacity="0.52"
        />
        <path
          d="M 34 110 A 86 21 0 0 0 206 110"
          fill="none"
          stroke="rgba(250, 250, 250, 0.42)"
          strokeWidth="1.2"
        />
      </g>
    </svg>
  );
}

export function CardsView() {
  const cachedMe = getCachedMe();
  const cachedCards = cachedMe ? getCachedSavedCards() : undefined;
  const cachedOrders = cachedMe ? getCachedOrderActivities() : undefined;

  const [me, setMe] = useState<Customer | null>(() => cachedMe ?? null);
  const [cards, setCards] = useState<SavedCard[]>(() => cachedCards?.items ?? []);
  const [orders, setOrders] = useState<OrderActivity[]>(() => cachedOrders?.items ?? []);
  const [available, setAvailable] = useState<boolean>(() => cachedCards?.available ?? isAccountPreview);
  const [loading, setLoading] = useState<boolean>(() => !cachedMe || !cachedCards);
  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [leaving, setLeaving] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [number, setNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [makeDefault, setMakeDefault] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const addDialogRef = useRef<HTMLDialogElement>(null);
  const addCloseRef = useRef<HTMLButtonElement>(null);
  const addSubmitRef = useRef<HTMLButtonElement>(null);
  const addClosingRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    vx: number;
    dx: number;
    axis: "pending" | "x" | "y";
  } | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const customer = getCachedMe() ?? (await getMe());
        if (!active) return;
        setMe(customer);
        const [cardsRes, ordersRes] = await Promise.all([
          listSavedCards(),
          listOrderActivities(),
        ]);
        if (!active) return;
        setCards(cardsRes.items);
        setAvailable(cardsRes.available);
        setOrders(ordersRes.items);
        setLoading(false);
      } catch (err) {
        if (!active || loginIfExpired(err, "/perfil/cartoes")) return;
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dialog = addDialogRef.current;
    if (!addOpen || !dialog) return;
    addClosingRef.current = false;
    if (!dialog.open) dialog.showModal();
    addCloseRef.current?.focus({ preventScroll: true });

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
  }, [addOpen]);

  async function closeAddSheet() {
    const dialog = addDialogRef.current;
    if (!dialog || !dialog.open || addClosingRef.current) return;
    addClosingRef.current = true;
    dialog.dataset.state = "closing";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      await new Promise((resolve) => window.setTimeout(resolve, 135));
    }
    if (dialog.isConnected && dialog.open) dialog.close();
    addClosingRef.current = false;
    setAddOpen(false);
    setFormError(null);
  }

  function openAddSheet() {
    setNumber("");
    setHolderName(me?.name ?? "");
    setExpiry("");
    setCvv("");
    setMakeDefault(cards.length === 0);
    setFormError(null);
    setAddOpen(true);
  }

  function goToCard(index: number) {
    const clamped = Math.max(0, Math.min(cards.length - 1, index));
    trackRef.current?.style.setProperty("--active", String(clamped));
    setActiveIndex(clamped);
    setConfirmRemoveId(null);
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (cards.length <= 1) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      vx: 0,
      dx: 0,
      axis: "pending",
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const rawDx = e.clientX - drag.startX;
    const rawDy = e.clientY - drag.startY;

    if (drag.axis === "pending") {
      if (Math.abs(rawDx) < 8 && Math.abs(rawDy) < 8) return;
      if (Math.abs(rawDy) > Math.abs(rawDx)) {
        drag.axis = "y";
        return;
      }
      drag.axis = "x";
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignora navegadores que não aceitam pointer capture em toque.
      }
      viewportRef.current?.classList.add(styles.viewportDragging);
      trackRef.current?.classList.add(styles.trackDragging);
    }

    if (drag.axis !== "x") return;

    const now = performance.now();
    const dt = now - drag.lastTime;
    if (dt > 0) {
      const instVx = (e.clientX - drag.lastX) / dt;
      drag.vx = drag.vx * 0.45 + instVx * 0.55;
      drag.lastX = e.clientX;
      drag.lastTime = now;
    }

    const atStart = activeIndex === 0 && rawDx > 0;
    const atEnd = activeIndex === cards.length - 1 && rawDx < 0;
    const resisted = atStart || atEnd ? rawDx * 0.24 : rawDx;
    drag.dx = rawDx;
    trackRef.current?.style.setProperty("--drag-x", `${resisted}px`);
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;

    if (drag.axis === "x") {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignora se já liberado.
      }

      if (Math.abs(drag.dx) > 8) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }

      let nextIndex = activeIndex;
      if (!cancelled) {
        const swipeNext = drag.dx <= -40 || drag.vx <= -0.24;
        const swipePrev = drag.dx >= 40 || drag.vx >= 0.24;
        if (swipeNext && activeIndex < cards.length - 1) nextIndex = activeIndex + 1;
        else if (swipePrev && activeIndex > 0) nextIndex = activeIndex - 1;
      }

      viewportRef.current?.classList.remove(styles.viewportDragging);
      const track = trackRef.current;
      if (track) {
        track.classList.remove(styles.trackDragging);
        void track.offsetWidth;
        track.style.setProperty("--active", String(nextIndex));
        track.style.setProperty("--drag-x", "0px");
      }

      if (nextIndex !== activeIndex) {
        setActiveIndex(nextIndex);
        setConfirmRemoveId(null);
      }
    }
  };

  const handleAddSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!isValidCardNumber(number)) {
      setFormError("Confira o número do cartão.");
      shake(addSubmitRef.current);
      return;
    }
    if (holderName.trim().length < 3) {
      setFormError("Informe o nome impresso no cartão.");
      shake(addSubmitRef.current);
      return;
    }
    if (!isValidExpiry(expiry)) {
      setFormError("Validade inválida ou vencida (use MM/AA).");
      shake(addSubmitRef.current);
      return;
    }
    const cvvDigits = onlyDigits(cvv);
    if (cvvDigits.length < 3 || cvvDigits.length > 4) {
      setFormError("Informe o código de segurança (CVV).");
      shake(addSubmitRef.current);
      return;
    }
    const updated = addPreviewCard({ number, holderName, expiry, makeDefault });
    setCards(updated);
    setActiveIndex(0);
    trackRef.current?.style.setProperty("--active", "0");
    pop(addSubmitRef.current);
    void closeAddSheet();
  };

  const handleSetDefault = (cardId: string, btn: HTMLButtonElement | null) => {
    setCards(setDefaultPreviewCard(cardId));
    pop(btn);
  };

  const handleConfirmRemove = (cardId: string) => {
    const updated = removePreviewCard(cardId);
    const nextIdx = Math.max(0, Math.min(updated.length - 1, activeIndex));
    setCards(updated);
    setActiveIndex(nextIdx);
    trackRef.current?.style.setProperty("--active", String(nextIdx));
    setConfirmRemoveId(null);
  };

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

  const activeCard = cards[activeIndex];
  const cardActivities = activeCard
    ? orders.filter((o) => o.cardId === activeCard.id)
    : [];
  const detectedBrand = cardBrand(number);
  const hasMultiple = cards.length > 1;

  return (
    <SiteShell
      backHref="/perfil"
      backLabel="Voltar"
      width="narrow"
      right={
        <AccountMenu
          customer={me}
          activeSection="cards"
          leaving={leaving}
          logoutError={logoutError}
          onLogout={handleLogout}
        />
      }
    >
      {!available || cards.length === 0 ? (
        <section className={styles.emptyStage}>
          <div className={styles.ghostCard} aria-hidden="true">
            <div className={styles.cardTop}>
              <div>
                <p className={styles.cardHolder}>{me?.name?.toUpperCase() ?? "SEU CARTÃO"}</p>
                <p className={styles.cardLabel}>Ingresso Livre</p>
              </div>
              <ContactlessIcon className={styles.nfcIcon} />
            </div>

            <div className={styles.cardCenter}>
              <OrbitalArtwork ghost />
              <p className={styles.cardNumber}>•••• •••• •••• ••••</p>
            </div>

            <div className={styles.cardBottom}>
              <div>
                <p className={styles.cardMetaLabel}>Expira</p>
                <p className={styles.cardMetaValue}>--/--</p>
              </div>
            </div>
          </div>

          <div className={styles.emptyCopy}>
            <h1 className={styles.emptyTitle}>Nenhum cartão salvo</h1>
            <p className={styles.emptyText}>
              {available
                ? "Adicione um cartão de exemplo para testar a visualização nesta aba."
                : "Os cartões salvos durante o checkout aparecerão aqui assim que os pagamentos online estiverem disponíveis."}
            </p>
            {available ? (
              <button type="button" className={styles.primaryBtn} onClick={openAddSheet}>
                <PlusIcon width={16} height={16} />
                <span>Adicionar cartão</span>
              </button>
            ) : (
              <Link href="/perfil" className={styles.secondaryBtn}>
                Voltar para Meus ingressos
              </Link>
            )}
          </div>
        </section>
      ) : (
        <div className={styles.content}>
          {/* Carrossel de cartões verticais */}
          <section className={styles.cardSection} aria-label="Cartões salvos">
            <div
              ref={viewportRef}
              className={[styles.viewport, hasMultiple ? styles.viewportMulti : ""].filter(Boolean).join(" ")}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
            >
              <div
                ref={trackRef}
                className={styles.track}
                style={{ "--active": activeIndex } as CSSProperties}
              >
                {cards.map((card, i) => {
                  const isCurrent = i === activeIndex;
                  return (
                    <div
                      key={card.id}
                      className={[
                        styles.slide,
                        hasMultiple && !isCurrent ? styles.slideDim : "",
                      ].filter(Boolean).join(" ")}
                      onClick={
                        !isCurrent
                          ? () => {
                              if (!suppressClickRef.current) goToCard(i);
                            }
                          : undefined
                      }
                    >
                      <article
                        className={styles.cardFace}
                        aria-label={`${card.label} final ${card.last4}`}
                      >
                        <div className={styles.cardTop}>
                          <div className={styles.cardIdentity}>
                            <p className={styles.cardHolder}>{card.holderName.toUpperCase()}</p>
                            <p className={styles.cardLabel}>{card.label}</p>
                          </div>
                          <ContactlessIcon className={styles.nfcIcon} />
                        </div>

                        <div className={styles.cardCenter}>
                          <OrbitalArtwork />
                          <p className={styles.cardNumber}>•••• •••• •••• {card.last4}</p>
                        </div>

                        <div className={styles.cardBottom}>
                          <div>
                            <p className={styles.cardMetaLabel}>Expira</p>
                            <p className={styles.cardMetaValue}>
                              {card.expMonth}/{card.expYear}
                            </p>
                          </div>
                          {card.isDefault ? (
                            <span className={styles.defaultTag}>
                              <CheckIcon width={12} height={12} />
                              <span>Padrão</span>
                            </span>
                          ) : (
                            <span className={styles.brandWord}>{card.brand}</span>
                          )}
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            </div>

            {hasMultiple && (
              <div className={styles.pager} role="tablist" aria-label="Selecionar cartão">
                {cards.map((card, i) => {
                  const isCurrent = i === activeIndex;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Cartão ${card.label} final ${card.last4}`}
                      className={styles.dotBtn}
                      onClick={() => goToCard(i)}
                    >
                      <span
                        className={[
                          styles.dotMark,
                          isCurrent ? styles.dotMarkActive : "",
                        ].filter(Boolean).join(" ")}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Identidade centralizada do cartão selecionado */}
          {activeCard && (
            <>
              <header className={styles.centerMeta}>
                <h1 className={styles.centerHolder}>{activeCard.holderName.toUpperCase()}</h1>
                <p className={styles.centerSub}>
                  {activeCard.label}
                  {activeCard.isDefault ? " · Padrão" : ""}
                  {me?.isExample ? " · Exemplo" : ""}
                </p>

                <div className={styles.quickActions}>
                  {!activeCard.isDefault && (
                    <button
                      type="button"
                      className={styles.chipBtn}
                      onClick={(e) => handleSetDefault(activeCard.id, e.currentTarget)}
                    >
                      Definir como padrão
                    </button>
                  )}
                  <button type="button" className={styles.chipBtn} onClick={openAddSheet}>
                    <PlusIcon width={14} height={14} />
                    <span>Adicionar cartão</span>
                  </button>
                </div>
              </header>

              {/* Atividades recentes + ação de remover no mesmo bloco empilhado */}
              <section className={styles.activitySection} aria-labelledby="atividades-cartao-titulo">
                <div className={styles.sectionBar}>
                  <h2 id="atividades-cartao-titulo" className={styles.sectionLabel}>
                    Atividades recentes
                  </h2>
                  <Link href="/perfil/pedidos" className={styles.sectionLink}>
                    Ver todos
                  </Link>
                </div>

                <div className={styles.stackList}>
                  {cardActivities.length > 0 ? (
                    cardActivities.map((item) => (
                      <Link
                        key={item.id}
                        href="/perfil/pedidos"
                        className={styles.stackRow}
                      >
                        <span className={styles.rowMain}>
                          <span className={styles.rowTitle}>{item.eventName.toUpperCase()}</span>
                          <span className={styles.rowDate}>
                            {formatActivityTimestamp(item.dateIso)}
                          </span>
                        </span>
                        <span className={styles.rowAmount}>
                          {formatAmountPlain(item.amountCents)}
                        </span>
                      </Link>
                    ))
                  ) : (
                    <div className={styles.stackEmpty}>
                      Nenhuma compra registrada neste cartão ainda.
                    </div>
                  )}

                  {confirmRemoveId === activeCard.id ? (
                    <div className={styles.confirmRow} role="region" aria-label="Confirmar remoção">
                      <p className={styles.confirmText}>
                        Remover {activeCard.brand} final {activeCard.last4}?
                      </p>
                      <div className={styles.confirmActions}>
                        <button
                          type="button"
                          className={styles.confirmCancel}
                          onClick={() => setConfirmRemoveId(null)}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className={styles.confirmDelete}
                          onClick={() => handleConfirmRemove(activeCard.id)}
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={styles.dangerRow}
                      onClick={() => setConfirmRemoveId(activeCard.id)}
                    >
                      <span className={styles.dangerLabel}>REMOVER CARTÃO</span>
                      <span className={styles.dangerDate}>
                        Adicionado em {formatShortDayMonth(activeCard.addedAt)}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}

      {/* Modal para adicionar cartão (apenas preview local até a API de tokenização existir) */}
      {addOpen && (
        <dialog
          ref={addDialogRef}
          className={styles.sheet}
          aria-labelledby="novo-cartao-titulo"
          onCancel={(e) => {
            e.preventDefault();
            void closeAddSheet();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) void closeAddSheet();
          }}
        >
          <div className={styles.sheetPaper}>
            <header className={styles.sheetHeader}>
              <h2 id="novo-cartao-titulo" className={styles.sheetTitle}>Adicionar cartão</h2>
              <button
                ref={addCloseRef}
                type="button"
                className={styles.sheetClose}
                aria-label="Fechar"
                onClick={() => void closeAddSheet()}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </header>

            <form className={styles.sheetForm} onSubmit={handleAddSubmit} noValidate>
              {formError && (
                <p className={styles.formError} role="alert">
                  <AlertCircleIcon width={16} height={16} />
                  <span>{formError}</span>
                </p>
              )}

              <div className={styles.field}>
                <label htmlFor="card-number" className={styles.label}>
                  <span>Número do cartão</span>
                  {detectedBrand && <span className={styles.brandHint}>{detectedBrand}</span>}
                </label>
                <input
                  id="card-number"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  placeholder="0000 0000 0000 0000"
                  value={number}
                  onChange={(e) => {
                    setNumber(formatCardNumber(e.target.value));
                    setFormError(null);
                  }}
                  className={styles.input}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="card-holder" className={styles.label}>
                  <span>Nome impresso no cartão</span>
                </label>
                <input
                  id="card-holder"
                  type="text"
                  autoComplete="cc-name"
                  placeholder="Como está no cartão"
                  value={holderName}
                  onChange={(e) => {
                    setHolderName(e.target.value);
                    setFormError(null);
                  }}
                  className={styles.input}
                />
              </div>

              <div className={styles.fieldRow}>
                <div className={styles.field}>
                  <label htmlFor="card-expiry" className={styles.label}>
                    <span>Validade</span>
                  </label>
                  <input
                    id="card-expiry"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    placeholder="MM/AA"
                    value={expiry}
                    onChange={(e) => {
                      setExpiry(formatExpiry(e.target.value));
                      setFormError(null);
                    }}
                    className={styles.input}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="card-cvv" className={styles.label}>
                    <span>CVV</span>
                  </label>
                  <input
                    id="card-cvv"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    placeholder="123"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => {
                      setCvv(onlyDigits(e.target.value).slice(0, 4));
                      setFormError(null);
                    }}
                    className={styles.input}
                  />
                </div>
              </div>

              <label className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={makeDefault}
                  onChange={(e) => setMakeDefault(e.target.checked)}
                />
                <span>Definir como cartão padrão</span>
              </label>

              <p className={styles.securityNote}>
                Modo exemplo: os dados ficam apenas em memória nesta aba e somem ao atualizar a página.
              </p>

              <button ref={addSubmitRef} type="submit" className={styles.primaryBtn}>
                Salvar cartão
              </button>
            </form>
          </div>
        </dialog>
      )}
    </SiteShell>
  );
}
