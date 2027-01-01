"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type WheelEvent } from "react";
import {
  AlertCircleIcon,
  ArrowUpRightIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  MoreVerticalIcon,
} from "@/components/Icons";
import { BackLink } from "@/components/site/BackLink";
import { ProgressiveImage } from "@/components/site/ProgressiveImage";
import { SiteShell } from "@/components/site/SiteShell";
import {
  getCachedTicket,
  getCachedTicketQr,
  getTicket,
  getTicketQr,
  invalidateTicketCache,
  loginIfExpired,
  qrImageCache,
  type TicketDetail,
} from "@/lib/account-api";
import { AuthApiError } from "@/lib/customer-auth";
import { formatDateShort, formatEventSchedule, formatTime } from "@/lib/event-api";
import { shake } from "@/lib/feedback";
import { canShowQr, eventWarning, type Ticket, type TicketEvent } from "@/lib/tickets";
import styles from "./Ticket.module.css";

type SlideState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: TicketDetail; qr?: string; qrError?: string }
  | { status: "missing"; message: string }
  | { status: "error"; message: string };

function ticketHref(id: string) {
  return `/ingresso/${encodeURIComponent(id)}`;
}

async function encodeQrImage(ticketId: string, payload: string): Promise<string> {
  return qrImageCache.load(ticketId, () =>
    QRCode.toDataURL(
      [{ mode: "byte", data: new TextEncoder().encode(payload) }],
      { margin: 2, scale: 8, errorCorrectionLevel: "M", color: { dark: "#09090b", light: "#ffffff" } },
    ),
  );
}

function buildInitialSlides(ticketId: string): { ids: string[]; slides: Record<string, SlideState> } {
  const cached = getCachedTicket(ticketId);
  if (!cached) {
    return { ids: [ticketId], slides: { [ticketId]: { status: "loading" } } };
  }
  const ids = cached.siblings.length > 0
    ? cached.siblings.map((s) => s.ticketId)
    : [ticketId];
  const slides: Record<string, SlideState> = {};
  for (const id of ids) {
    const detail = getCachedTicket(id);
    if (detail) {
      const payload = getCachedTicketQr(id);
      const qr = payload ? qrImageCache.get(id) : undefined;
      slides[id] = { status: "ready", data: detail, qr };
    } else {
      slides[id] = { status: "idle" };
    }
  }
  return { ids, slides };
}

function getStamp(event: TicketEvent, ticket: Ticket): {
  kind: "validated" | "error";
  label: string;
  detail?: string;
} {
  if (ticket.status === "used") {
    return {
      kind: "validated",
      label: "Validado",
      detail: ticket.usedAt
        ? `${formatDateShort(ticket.usedAt)} · ${formatTime(ticket.usedAt)}`
        : undefined,
    };
  }
  if (ticket.status === "expired") {
    return { kind: "error", label: "Expirado" };
  }
  if (ticket.status === "cancelled") {
    return { kind: "error", label: "Cancelado" };
  }
  if (ticket.status === "refunded" || ticket.status === "refund_approved") {
    return { kind: "error", label: "Reembolsado" };
  }
  if (event.status === "cancelled" || event.status === "cancelling") {
    return { kind: "error", label: "Evento cancelado" };
  }
  if (event.status === "finished") {
    return { kind: "error", label: "Encerrado" };
  }
  return { kind: "error", label: "Indisponível" };
}

export function TicketView({ ticketId }: { ticketId: string }) {
  const initial = buildInitialSlides(ticketId);
  const [ids, setIds] = useState<string[]>(initial.ids);
  const [slides, setSlides] = useState<Record<string, SlideState>>(initial.slides);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, initial.ids.indexOf(ticketId)));
  const [optionsOpen, setOptionsOpen] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const initializedIdRef = useRef(false);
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
  const wheelCooldownRef = useRef(0);
  const retryRef = useRef<HTMLButtonElement>(null);
  const optionsDialogRef = useRef<HTMLDialogElement>(null);
  const optionsCloseRef = useRef<HTMLButtonElement>(null);
  const optionsClosingRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const dialog = optionsDialogRef.current;
    if (!optionsOpen || !dialog) return;
    optionsClosingRef.current = false;
    if (!dialog.open) dialog.showModal();
    optionsCloseRef.current?.focus({ preventScroll: true });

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
  }, [optionsOpen]);

  const closeOptions = useCallback(async () => {
    const dialog = optionsDialogRef.current;
    if (!dialog || !dialog.open || optionsClosingRef.current) return;
    optionsClosingRef.current = true;
    dialog.dataset.state = "closing";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      await new Promise((resolve) => window.setTimeout(resolve, 170));
    }
    if (dialog.isConnected && dialog.open) dialog.close();
    optionsClosingRef.current = false;
    setOptionsOpen(false);
  }, []);

  const loadSlide = useCallback(async (id: string, options?: { force?: boolean; silent?: boolean }) => {
    const force = Boolean(options?.force);
    const silent = Boolean(options?.silent);

    if (force) {
      invalidateTicketCache(id);
    }

    if (!force) {
      const cachedDetail = getCachedTicket(id);
      if (cachedDetail) {
        const eligible = canShowQr(cachedDetail.event, cachedDetail.ticket);
        const cachedPayload = eligible ? getCachedTicketQr(id) : undefined;
        const cachedImg = cachedPayload ? qrImageCache.get(id) : undefined;
        if (!eligible || cachedImg) {
          if (mountedRef.current) {
            setSlides((prev) => ({
              ...prev,
              [id]: { status: "ready", data: cachedDetail, qr: cachedImg },
            }));
          }
          return;
        }
      }
    }

    if (!silent && mountedRef.current) {
      setSlides((prev) => {
        const cur = prev[id];
        if (!force && cur?.status === "ready") return prev;
        return { ...prev, [id]: { status: "loading" } };
      });
    }

    try {
      const data = await getTicket(id, undefined, { force });
      if (!mountedRef.current) return;

      if (data.siblings.length > 0) {
        const nextIds = data.siblings.map((s) => s.ticketId);
        setIds((prev) => {
          if (prev.length === nextIds.length && prev.every((v, i) => v === nextIds[i])) return prev;
          return nextIds;
        });
      }

      setSlides((prev) => ({
        ...prev,
        [id]: { status: "ready", data, qr: prev[id]?.status === "ready" ? prev[id].qr : undefined },
      }));

      if (!canShowQr(data.event, data.ticket)) return;

      try {
        const payload = await getTicketQr(id, undefined, { force });
        if (!mountedRef.current) return;
        const qr = await encodeQrImage(id, payload);
        if (!mountedRef.current) return;
        setSlides((prev) => ({ ...prev, [id]: { status: "ready", data, qr } }));
      } catch (err) {
        if (!mountedRef.current) return;
        if (!silent && loginIfExpired(err, ticketHref(id))) return;
        if (err instanceof AuthApiError && err.code === "ticket_qr_not_found") {
          invalidateTicketCache(id);
          const updated = await getTicket(id, undefined, { force: true });
          if (!mountedRef.current) return;
          setSlides((prev) => ({
            ...prev,
            [id]: {
              status: "ready",
              data: updated,
              qrError: canShowQr(updated.event, updated.ticket) ? err.message : undefined,
            },
          }));
          return;
        }
        setSlides((prev) => ({
          ...prev,
          [id]: {
            status: "ready",
            data,
            qrError: err instanceof AuthApiError && err.code === "ticket_qr_unavailable"
              ? err.message
              : "QR indisponível",
          },
        }));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      if (!silent && loginIfExpired(err, ticketHref(id))) return;
      if (silent) return;
      if (err instanceof AuthApiError && ["ticket_not_found", "invalid_ticket_id"].includes(err.code)) {
        setSlides((prev) => ({ ...prev, [id]: { status: "missing", message: err.message } }));
      } else {
        setSlides((prev) => ({
          ...prev,
          [id]: { status: "error", message: "Confira sua conexão e tente de novo." },
        }));
      }
    }
  }, []);

  useEffect(() => {
    void loadSlide(ticketId);
  }, [ticketId, loadSlide]);

  // Sincroniza o índice inicial assim que a lista de irmãos chega.
  useEffect(() => {
    if (initializedIdRef.current || ids.length <= 1) return;
    const idx = ids.indexOf(ticketId);
    if (idx >= 0) {
      setActiveIndex(idx);
      initializedIdRef.current = true;
    }
  }, [ids, ticketId]);

  const activeId = ids[activeIndex] ?? ticketId;
  const activeSlide: SlideState = slides[activeId] ?? { status: "loading" };

  // Carrega o ingresso ativo e adia o pré-carregamento/URL para não travar a transição.
  useEffect(() => {
    void loadSlide(activeId);
    const timer = window.setTimeout(() => {
      const nextId = ids[activeIndex + 1];
      if (nextId) void loadSlide(nextId, { silent: true });
      const prevId = ids[activeIndex - 1];
      if (prevId) void loadSlide(prevId, { silent: true });
      if (activeId) {
        const target = ticketHref(activeId);
        if (window.location.pathname !== target) {
          window.history.replaceState(null, "", target);
        }
      }
    }, 360);
    return () => window.clearTimeout(timer);
  }, [activeId, activeIndex, ids, loadSlide]);

  useEffect(() => {
    if (activeSlide.status === "error" || (activeSlide.status === "ready" && activeSlide.qrError)) {
      shake(retryRef.current);
    }
  }, [activeSlide]);

  const goToIndex = useCallback((targetIndex: number) => {
    const clamped = Math.max(0, Math.min(ids.length - 1, targetIndex));
    trackRef.current?.style.setProperty("--active", String(clamped));
    setActiveIndex(clamped);
  }, [ids.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (optionsOpen || e.altKey || e.metaKey || e.ctrlKey || ids.length <= 1) return;
      if (e.key === "ArrowLeft" && activeIndex > 0) goToIndex(activeIndex - 1);
      if (e.key === "ArrowRight" && activeIndex < ids.length - 1) goToIndex(activeIndex + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIndex, ids.length, goToIndex, optionsOpen]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (ids.length <= 1) return;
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
        // Alguns navegadores móveis ignoram pointer capture em toques sintéticos.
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
    const atEnd = activeIndex === ids.length - 1 && rawDx < 0;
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
        // Ignora se o navegador já liberou o ponteiro.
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
        if (swipeNext && activeIndex < ids.length - 1) {
          nextIndex = activeIndex + 1;
        } else if (swipePrev && activeIndex > 0) {
          nextIndex = activeIndex - 1;
        }
      }

      viewportRef.current?.classList.remove(styles.viewportDragging);
      const track = trackRef.current;
      if (track) {
        // Reativa a transição exatamente a partir da posição onde o dedo soltou, sem salto.
        track.classList.remove(styles.trackDragging);
        void track.offsetWidth;
        track.style.setProperty("--active", String(nextIndex));
        track.style.setProperty("--drag-x", "0px");
      }

      if (nextIndex !== activeIndex) {
        setActiveIndex(nextIndex);
      }
    }
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (ids.length <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 22) return;
    const now = performance.now();
    if (now < wheelCooldownRef.current) return;
    wheelCooldownRef.current = now + 360;
    if (e.deltaX > 0 && activeIndex < ids.length - 1) {
      goToIndex(activeIndex + 1);
    } else if (e.deltaX < 0 && activeIndex > 0) {
      goToIndex(activeIndex - 1);
    }
  };

  const eventSource =
    activeSlide.status === "ready"
      ? activeSlide.data
      : Object.values(slides).find(
          (s): s is Extract<SlideState, { status: "ready" }> => s.status === "ready",
        )?.data;

  if (!eventSource) {
    if (activeSlide.status === "loading" || activeSlide.status === "idle") {
      return (
        <div className={styles.page}>
          <div className={styles.shell}>
            <header className={styles.topBar}>
              <BackLink fallbackHref="/perfil" label="Voltar" className={styles.iconBtn} />
              <span className={`il-skel ${styles.skelTitle}`} aria-hidden="true" />
              <span className={styles.iconSpacer} aria-hidden="true" />
            </header>
            <main className={styles.main}>
              <div className={styles.carouselArea}>
                <div className={styles.skelTicket} role="status" aria-busy="true" aria-label="Carregando ingresso">
                  <div className={styles.skelHead}>
                    <span className={`il-skel ${styles.skelBadge}`} />
                    <span className={`il-skel ${styles.skelSeq}`} />
                  </div>
                  <span className={`il-skel ${styles.skelQr}`} />
                  <div className={styles.skelFoot}>
                    <span className={`il-skel ${styles.skelName}`} />
                    <span className={`il-skel ${styles.skelMeta}`} />
                  </div>
                </div>
              </div>
              <footer className={styles.bottomDock}>
                <span className={`il-skel ${styles.skelBtn}`} aria-hidden="true" />
              </footer>
            </main>
          </div>
        </div>
      );
    }
    return (
      <SiteShell backHref="/perfil" backLabel="Voltar" width="narrow">
        <div className={styles.statePanel} role="alert">
          <span className={styles.stateIcon}><AlertCircleIcon width={22} height={22} /></span>
          <h1 className={styles.stateTitle}>
            {activeSlide.status === "missing" ? "Ingresso não encontrado" : "Não deu para abrir o ingresso"}
          </h1>
          <p className={styles.stateText}>
            {activeSlide.status === "missing" || activeSlide.status === "error"
              ? activeSlide.message
              : ""}
          </p>
          {activeSlide.status === "error" ? (
            <button
              ref={retryRef}
              type="button"
              className={styles.primaryBtn}
              onClick={() => void loadSlide(activeId, { force: true })}
            >
              Tentar de novo
            </button>
          ) : (
            <Link href="/perfil" replace className={styles.primaryBtn}>Ver meus ingressos</Link>
          )}
        </div>
      </SiteShell>
    );
  }

  const { event } = eventSource;
  const activeDetail = activeSlide.status === "ready" ? activeSlide.data : undefined;
  const activeTicket = activeDetail?.ticket ?? eventSource.ticket;
  const activeEvent = activeDetail?.event ?? event;
  const activeSchedule = formatEventSchedule(activeEvent.startsAt, activeEvent.endsAt);
  const activeWarning = eventWarning(activeEvent.status);
  const hasMultiple = ids.length > 1;
  const hasNext = activeIndex < ids.length - 1;

  return (
    <div className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true">
        {activeEvent.coverUrl && (
          <ProgressiveImage
            src={activeEvent.coverUrl}
            alt=""
            wrapperClassName={styles.backdropWrap}
            className={styles.backdropImg}
            fetchPriority="high"
            decoding="async"
          />
        )}
      </div>

      <div className={styles.shell}>
        <header className={styles.topBar}>
          <BackLink fallbackHref="/perfil" label="Voltar" className={styles.iconBtn} />
          <span className={styles.topTitle} aria-live="polite">
            {hasMultiple ? `Ingresso ${activeIndex + 1} de ${ids.length}` : "Seu ingresso"}
          </span>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="Mais opções"
            aria-haspopup="dialog"
            aria-expanded={optionsOpen}
            onClick={() => setOptionsOpen(true)}
          >
            <MoreVerticalIcon />
          </button>
        </header>

        <main className={styles.main}>
          <div className={styles.carouselArea}>
            <div
              ref={viewportRef}
              className={[
                styles.viewport,
                hasMultiple ? styles.viewportMulti : "",
              ].filter(Boolean).join(" ")}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
              onWheel={handleWheel}
            >
              <div
                ref={trackRef}
                className={styles.track}
                style={{ "--active": activeIndex } as CSSProperties}
              >
                {ids.map((id, i) => {
                  const slide: SlideState = slides[id] ?? { status: "idle" };
                  const detail = slide.status === "ready" ? slide.data : undefined;
                  const ticket = detail?.ticket;
                  const slideEvent = detail?.event ?? event;
                  const eligible = ticket ? canShowQr(slideEvent, ticket) : false;
                  const stamp = ticket && !eligible ? getStamp(slideEvent, ticket) : null;
                  const schedule = formatEventSchedule(slideEvent.startsAt, slideEvent.endsAt);
                  const isActive = i === activeIndex;

                  return (
                    <div
                      key={id}
                      className={[
                        styles.slide,
                        hasMultiple && !isActive ? styles.slideDim : "",
                      ].filter(Boolean).join(" ")}
                      onClick={
                        !isActive
                          ? () => {
                              if (!suppressClickRef.current) goToIndex(i);
                            }
                          : undefined
                      }
                    >
                      <article
                        className={[
                          styles.paper,
                          ticket && !eligible ? styles.paperInactive : "",
                        ].filter(Boolean).join(" ")}
                        aria-label={ticket ? `${slideEvent.name} — ${ticket.ticketName}` : `Ingresso ${i + 1}`}
                      >
                        {/* Cabeçalho do ingresso + palco óptico do QR */}
                        <div className={styles.paperTop}>
                          <div className={styles.ticketHeader}>
                            <div className={styles.ticketTagGroup}>
                              <span className={styles.ticketBadge}>
                                {ticket ? ticket.ticketName : "\u00a0"}
                              </span>
                              {ticket?.batchLabel && (
                                <span className={styles.ticketBatch}>{ticket.batchLabel}</span>
                              )}
                            </div>
                            <span className={styles.ticketSeq}>
                              {hasMultiple
                                ? `${String(i + 1).padStart(2, "0")} / ${String(ids.length).padStart(2, "0")}`
                                : "Ingresso Livre"}
                            </span>
                          </div>

                          <div className={styles.qrWrap} aria-live={isActive ? "polite" : "off"}>
                            <div className={styles.qrStage}>
                              <span className={`${styles.qrCorner} ${styles.qrCornerTl}`} aria-hidden="true" />
                              <span className={`${styles.qrCorner} ${styles.qrCornerTr}`} aria-hidden="true" />
                              <span className={`${styles.qrCorner} ${styles.qrCornerBl}`} aria-hidden="true" />
                              <span className={`${styles.qrCorner} ${styles.qrCornerBr}`} aria-hidden="true" />

                              {slide.status === "loading" || slide.status === "idle" ? (
                                <div className={styles.qrBox}>
                                  <span className={styles.qrLoading} role="status" aria-label="Carregando QR Code" />
                                </div>
                              ) : slide.status !== "ready" ? (
                                <div className={styles.qrBox} role="alert">
                                  <img
                                    src="/assets/qr-blur.svg"
                                    alt=""
                                    draggable={false}
                                    className={styles.qrBlurImg}
                                    width={192}
                                    height={192}
                                  />
                                  <div className={styles.stampOverlay}>
                                    <span className={`${styles.stamp} ${styles.stampError}`}>Indisponível</span>
                                    {slide.status === "error" && (
                                      <button
                                        ref={isActive ? retryRef : undefined}
                                        type="button"
                                        className={styles.retryBtn}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void loadSlide(id, { force: true });
                                        }}
                                      >
                                        Tentar de novo
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ) : !eligible && stamp ? (
                                <div className={styles.qrBox}>
                                  <img
                                    src="/assets/qr-blur.svg"
                                    alt=""
                                    draggable={false}
                                    className={styles.qrBlurImg}
                                    width={192}
                                    height={192}
                                  />
                                  <div className={styles.stampOverlay}>
                                    <span
                                      className={[
                                        styles.stamp,
                                        stamp.kind === "validated" ? styles.stampValidated : styles.stampError,
                                      ].join(" ")}
                                    >
                                      {stamp.kind === "validated" && <CheckIcon width={14} height={14} />}
                                      {stamp.label}
                                    </span>
                                    {stamp.detail && <span className={styles.stampDetail}>{stamp.detail}</span>}
                                  </div>
                                </div>
                              ) : slide.qrError ? (
                                <div className={styles.qrBox} role="alert">
                                  <img
                                    src="/assets/qr-blur.svg"
                                    alt=""
                                    draggable={false}
                                    className={styles.qrBlurImg}
                                    width={192}
                                    height={192}
                                  />
                                  <div className={styles.stampOverlay}>
                                    <span className={`${styles.stamp} ${styles.stampError}`}>Sem QR</span>
                                    <button
                                      ref={isActive ? retryRef : undefined}
                                      type="button"
                                      className={styles.retryBtn}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        void loadSlide(id, { force: true });
                                      }}
                                    >
                                      Tentar de novo
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className={styles.qrBox}>
                                  {slide.qr ? (
                                    <img
                                      src={slide.qr}
                                      alt="QR Code de entrada"
                                      draggable={false}
                                      className={styles.qrImg}
                                      width={192}
                                      height={192}
                                    />
                                  ) : (
                                    <span className={styles.qrLoading} role="status" aria-label="Carregando QR Code" />
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Picote físico com recortes laterais profundos */}
                        <div className={styles.notchRow} aria-hidden="true" />

                        {/* Canhoto inferior: nome do evento + grade essencial */}
                        <div className={styles.paperBottom}>
                          <h1 className={styles.eventName}>{slideEvent.name}</h1>

                          <dl className={styles.facts}>
                            <div className={styles.factCell}>
                              <dt>Data</dt>
                              <dd>{schedule.short}</dd>
                            </div>
                            {ticket?.deadline ? (
                              <div className={`${styles.factCell} ${styles.factCellRight}`}>
                                <dt>Entrada até</dt>
                                <dd>{formatTime(ticket.deadline)}</dd>
                              </div>
                            ) : (
                              <div className={`${styles.factCell} ${styles.factCellRight}`}>
                                <dt>Local</dt>
                                <dd>{slideEvent.venueName}</dd>
                              </div>
                            )}
                          </dl>
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            </div>

            {hasMultiple && (
              <div className={styles.pager} role="tablist" aria-label="Ingressos deste evento">
                {ids.map((id, i) => {
                  const isCurrent = i === activeIndex;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Ingresso ${i + 1} de ${ids.length}`}
                      className={styles.dotBtn}
                      onClick={() => goToIndex(i)}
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
          </div>

          {/* Rodapé fixo na parte inferior */}
          <footer className={styles.bottomDock}>
            {hasNext ? (
              <button
                type="button"
                className={styles.nextBtn}
                onClick={() => goToIndex(activeIndex + 1)}
              >
                Próximo ingresso
                <ChevronRightIcon width={17} height={17} />
              </button>
            ) : (
              <BackLink
                fallbackHref="/perfil"
                label="Voltar para Meus ingressos"
                className={styles.homeBtn}
              />
            )}
          </footer>
        </main>
      </div>

      {/* Menu ⋮ com informações secundárias */}
      {optionsOpen && (
        <dialog
          ref={optionsDialogRef}
          className={styles.sheet}
          aria-labelledby="opcoes-ingresso-titulo"
          onCancel={(e) => {
            e.preventDefault();
            void closeOptions();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) void closeOptions();
          }}
        >
          <div className={styles.sheetPaper}>
            <header className={styles.sheetHeader}>
              <h2 id="opcoes-ingresso-titulo" className={styles.sheetTitle}>Detalhes do ingresso</h2>
              <button
                ref={optionsCloseRef}
                type="button"
                className={styles.sheetClose}
                aria-label="Fechar"
                onClick={() => void closeOptions()}
              >
                <CloseIcon width={18} height={18} />
              </button>
            </header>

            <div className={styles.sheetBody}>
              {activeWarning && <p className={styles.sheetWarning}>{activeWarning}</p>}
              {activeDetail?.isExample && (
                <p className={styles.sheetWarning}>Exemplo — este QR Code não vale para entrada.</p>
              )}

              <dl className={styles.sheetFacts}>
                <div>
                  <dt>Data</dt>
                  <dd>{activeSchedule.day}</dd>
                </div>
                <div>
                  <dt>Horário (Brasília)</dt>
                  <dd>{activeSchedule.time}</dd>
                </div>
                <div>
                  <dt>Tipo</dt>
                  <dd>
                    {activeTicket.ticketName}
                    {activeTicket.batchLabel ? ` · ${activeTicket.batchLabel}` : ""}
                  </dd>
                </div>
                {activeTicket.deadline && (
                  <div>
                    <dt>Entrada até</dt>
                    <dd>{formatTime(activeTicket.deadline)} · {formatDateShort(activeTicket.deadline)}</dd>
                  </div>
                )}
                {activeTicket.holderName && (
                  <div className={styles.factWide}>
                    <dt>Titular</dt>
                    <dd>
                      {activeTicket.holderName}
                      {activeTicket.holderCpfMasked ? ` · CPF ${activeTicket.holderCpfMasked}` : ""}
                    </dd>
                  </div>
                )}
                {activeTicket.orderId && (
                  <div className={styles.factWide}>
                    <dt>Pedido</dt>
                    <dd>{activeTicket.orderId.toUpperCase()}</dd>
                  </div>
                )}
                <div className={styles.factWide}>
                  <dt>Local</dt>
                  <dd>
                    {activeEvent.venueName}
                    {activeEvent.venueAddress && (
                      <span className={styles.sheetAddress}>{activeEvent.venueAddress}</span>
                    )}
                  </dd>
                </div>
              </dl>

              {activeTicket.entryNotes && (
                <p className={styles.sheetNotes}>{activeTicket.entryNotes}</p>
              )}

              <div className={styles.sheetActions}>
                {activeEvent.mapsUrl && (
                  <a
                    href={activeEvent.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.sheetAction}
                  >
                    <span>Como chegar</span>
                    <ArrowUpRightIcon width={16} height={16} />
                  </a>
                )}
                <Link
                  href={`/evento/${encodeURIComponent(activeEvent.slug)}`}
                  className={styles.sheetAction}
                  onClick={() => setOptionsOpen(false)}
                >
                  <span>Ver página do evento</span>
                  <ChevronRightIcon width={16} height={16} />
                </Link>
              </div>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
