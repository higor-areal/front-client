"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import type { AuthSuccessResult, EventContextSummary } from "@/lib/auth-api";
import {
  buildFlowHref,
  clearAuthDraft,
  sanitizeRelativeRedirect,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { ArrowLeftIcon, CheckCircleIcon } from "./Icons";
import styles from "./AuthShell.module.css";

interface StepProgress {
  current: number;
  total: number;
}

interface AuthShellProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
  backHref?: string;
  backLabel?: string;
  onBackClick?: () => void;
  stepProgress?: StepProgress;
  children: ReactNode;
}

export function AuthShell({
  eventContext,
  query,
  backHref,
  backLabel = "Voltar",
  onBackClick,
  stepProgress,
  children,
}: AuthShellProps) {
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const handleBackToEvent = () => {
    if (window.history.length > 1) {
      window.history.back();
      return;
    }
    if (safeRedirect) {
      window.location.assign(safeRedirect);
    }
  };

  const showTopRow = Boolean(backHref || onBackClick || stepProgress);

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link href={buildFlowHref("/entrar", query)} className={styles.brand}>
          <img
            src="/brand-icon.png"
            alt=""
            width={30}
            height={30}
            className={styles.brandIconImg}
          />
          <span>Ingresso Livre</span>
        </Link>

        {eventContext && (
          <button
            type="button"
            className={styles.navBack}
            onClick={handleBackToEvent}
          >
            <ArrowLeftIcon />
            <span>Voltar para o evento</span>
          </button>
        )}
      </header>

      <main className={styles.main}>
        {eventContext && (
          <aside className={styles.eventStrip} aria-label="Resumo do evento">
            <div className={styles.eventLeft}>
              <div className={styles.eventBadge} aria-hidden="true">
                {eventContext.badgeCode}
              </div>
              <div className={styles.eventInfo}>
                <div className={styles.eventTitleRow}>
                  <span className={styles.eventName}>{eventContext.name}</span>
                  {eventContext.isExample && (
                    <span className={styles.exampleTag}>Exemplo</span>
                  )}
                </div>
                <p className={styles.eventMeta}>
                  {eventContext.dateLabel} · {eventContext.venue}
                </p>
              </div>
            </div>

            {(eventContext.totalLabel || eventContext.ticketCountLabel) && (
              <div className={styles.eventRight}>
                <div className={styles.eventPrimaryStat}>
                  {eventContext.totalLabel || eventContext.ticketCountLabel}
                </div>
                <div className={styles.eventSecondaryStat}>
                  {eventContext.totalLabel
                    ? eventContext.ticketCountLabel
                    : "Reserva mantida"}
                </div>
              </div>
            )}
          </aside>
        )}

        <section className={styles.card}>
          {showTopRow && (
            <div className={styles.cardTopRow}>
              {onBackClick ? (
                <button
                  type="button"
                  className={styles.inlineBack}
                  onClick={onBackClick}
                >
                  <ArrowLeftIcon width={14} height={14} />
                  <span>{backLabel}</span>
                </button>
              ) : backHref ? (
                <Link href={backHref} className={styles.inlineBack}>
                  <ArrowLeftIcon width={14} height={14} />
                  <span>{backLabel}</span>
                </Link>
              ) : null}

              {stepProgress && (
                <div
                  className={styles.stepTracker}
                  aria-label={`Passo ${stepProgress.current} de ${stepProgress.total}`}
                >
                  <div className={styles.stepBars} aria-hidden="true">
                    {Array.from({ length: stepProgress.total }, (_, idx) => (
                      <span
                        key={idx}
                        className={[
                          styles.stepBar,
                          idx < stepProgress.current ? styles.stepBarActive : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      />
                    ))}
                  </div>
                  <span className={styles.stepLabel}>
                    {stepProgress.current}/{stepProgress.total}
                  </span>
                </div>
              )}
            </div>
          )}

          {children}
        </section>
      </main>
    </div>
  );
}

interface ContactChipProps {
  displayValue: string;
  editHref: string;
  actionLabel?: string;
}

export function ContactChip({
  displayValue,
  editHref,
  actionLabel = "Trocar",
}: ContactChipProps) {
  return (
    <div className={styles.contactChip}>
      <span className={styles.contactChipText}>{displayValue}</span>
      <Link href={editHref} className={styles.contactChipAction}>
        {actionLabel}
      </Link>
    </div>
  );
}

interface AuthSuccessPanelProps {
  result: AuthSuccessResult;
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
  headline?: string;
}

export function AuthSuccessPanel({
  result,
  eventContext,
  query,
  headline = "Acesso confirmado.",
}: AuthSuccessPanelProps) {
  return (
    <div className={styles.stateBlock}>
      <div className={styles.alertSuccess} role="status">
        <CheckCircleIcon className={styles.alertSuccessIcon} />
        <div>
          <strong>{headline}</strong> Modo demonstrativo ativo — configure
          NEXT_PUBLIC_API_BASE_URL para conectar à sua API.
        </div>
      </div>

      <div className={styles.metaList}>
        {result.customerName && (
          <div className={styles.metaRow}>
            <span className={styles.metaKey}>Nome</span>
            <span className={styles.metaVal}>{result.customerName}</span>
          </div>
        )}
        <div className={styles.metaRow}>
          <span className={styles.metaKey}>Identificação</span>
          <span className={styles.metaVal}>{result.identifier}</span>
        </div>
        {eventContext && (
          <div className={styles.metaRow}>
            <span className={styles.metaKey}>Evento preservado</span>
            <span className={styles.metaVal}>{eventContext.name}</span>
          </div>
        )}
        <div className={styles.metaRow}>
          <span className={styles.metaKey}>Próximo destino</span>
          <span className={styles.metaVal}>{result.redirectTo}</span>
        </div>
      </div>

      <Link
        href={buildFlowHref("/entrar", query)}
        className={styles.secondaryBtn}
        onClick={() => clearAuthDraft()}
      >
        Voltar ao início do acesso
      </Link>
    </div>
  );
}
