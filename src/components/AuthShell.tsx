"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { AuthSuccessResult, EventContextSummary } from "@/lib/auth-api";
import {
  buildFlowHref,
  clearAuthDraft,
  readLastEventPath,
  sanitizeRelativeRedirect,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { navigateBack } from "@/lib/navigation";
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
  const router = useRouter();
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);
  const [lastEventPath, setLastEventPath] = useState<string | undefined>(undefined);

  useEffect(() => {
    setLastEventPath(readLastEventPath());
  }, []);

  const handleBack = () => {
    if (onBackClick) {
      onBackClick();
      return;
    }
    const fallback =
      backHref ??
      (eventContext?.ref
        ? `/evento/${encodeURIComponent(eventContext.ref)}`
        : lastEventPath ?? safeRedirect);
    navigateBack(router, fallback);
  };

  const showBack = Boolean(onBackClick || backHref || eventContext || lastEventPath);

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        {showBack ? (
          <button
            type="button"
            className={styles.topBack}
            onClick={handleBack}
          >
            <ArrowLeftIcon />
            <span>{backLabel}</span>
          </button>
        ) : (
          <span />
        )}

        {stepProgress && (
          <div
            className={styles.stepBars}
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={stepProgress.total}
            aria-valuenow={stepProgress.current}
            aria-label={`Passo ${stepProgress.current} de ${stepProgress.total}`}
          >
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
        )}
      </header>

      <main className={styles.main}>
        <section className={styles.stack}>
          <div className={styles.headerBlock}>
            <Link
              href={buildFlowHref("/entrar", query)}
              className={styles.brandMarkLink}
              aria-label="Ingresso Livre"
            >
              <img
                src="/brand-icon.png"
                alt=""
                width={40}
                height={40}
                className={styles.brandIconImg}
              />
            </Link>
          </div>

          {eventContext && (
            <aside className={styles.eventCard} aria-label="Evento selecionado">
              {eventContext.coverUrl ? (
                <img
                  src={eventContext.coverUrl}
                  alt=""
                  width={44}
                  height={44}
                  className={styles.eventThumbImg}
                />
              ) : (
                <div className={styles.eventThumb} aria-hidden="true">
                  {eventContext.badgeCode}
                </div>
              )}

              <div className={styles.eventBody}>
                <div className={styles.eventTitleRow}>
                  <span className={styles.eventName}>{eventContext.name}</span>
                  {eventContext.isExample && (
                    <span className={styles.exampleTag}>Exemplo</span>
                  )}
                </div>
                <p className={styles.eventMeta}>
                  {eventContext.dateLabel}
                  {eventContext.ticketCountLabel
                    ? ` · ${eventContext.ticketCountLabel}`
                    : ""}
                  {eventContext.totalLabel
                    ? ` · ${eventContext.totalLabel}`
                    : ""}
                </p>
              </div>
            </aside>
          )}

          {children}
        </section>
      </main>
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
          <strong>{headline}</strong> Modo exemplo: nenhum dado foi enviado ao
          servidor.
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

      <Link href={result.redirectTo} className={styles.primaryBtn}>
        {result.redirectTo.startsWith("/checkout")
          ? "Continuar para o pagamento"
          : "Continuar"}
      </Link>

      <Link
        href={buildFlowHref("/entrar", query)}
        className={styles.secondaryBtn}
        onClick={() => clearAuthDraft()}
      >
        Voltar ao início
      </Link>
    </div>
  );
}
