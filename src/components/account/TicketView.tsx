"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon, ArrowLeftIcon, ArrowUpRightIcon, ChevronRightIcon, CopyIcon, CheckIcon,
} from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import { getTicket, getTicketQr, loginIfExpired, type TicketDetail } from "@/lib/account-api";
import { AuthApiError } from "@/lib/customer-auth";
import { formatEventSchedule, formatDateShort, formatTime } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import { canShowQr, eventWarning, ticketLabels } from "@/lib/tickets";
import styles from "./Ticket.module.css";

type State =
  | { status: "loading" }
  | { status: "ready"; data: TicketDetail; qr?: string; qrError?: string }
  | { status: "missing" | "error"; message: string };

function ticketHref(id: string) {
  return `/ingresso/${encodeURIComponent(id)}`;
}

export function TicketView({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [revision, setRevision] = useState(0);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let controller: AbortController | undefined;

    async function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      setState({ status: "loading" });
      try {
        const data = await getTicket(ticketId, signal);
        if (signal.aborted) return;
        setState({ status: "ready", data });
        if (!canShowQr(data.event, data.ticket)) return;

        try {
          const payload = await getTicketQr(ticketId, signal);
          if (signal.aborted) return;
          const qr = await QRCode.toDataURL(
            [{ mode: "byte", data: new TextEncoder().encode(payload) }],
            { margin: 4, scale: 12, errorCorrectionLevel: "M", color: { dark: "#09090b", light: "#ffffff" } },
          );
          if (!signal.aborted) setState({ status: "ready", data, qr });
        } catch (err) {
          if (signal.aborted || loginIfExpired(err, ticketHref(ticketId))) return;
          if (err instanceof AuthApiError && err.code === "ticket_qr_not_found") {
            // A portaria pode ter usado o ingresso entre as duas chamadas.
            const updated = await getTicket(ticketId, signal);
            if (signal.aborted) return;
            setState({
              status: "ready", data: updated,
              qrError: canShowQr(updated.event, updated.ticket) ? err.message : undefined,
            });
            return;
          }
          setState({
            status: "ready", data,
            qrError: err instanceof AuthApiError && err.code === "ticket_qr_unavailable"
              ? err.message : "Não foi possível carregar o QR Code.",
          });
        }
      } catch (err) {
        if (signal.aborted || loginIfExpired(err, ticketHref(ticketId))) return;
        if (err instanceof AuthApiError && ["ticket_not_found", "invalid_ticket_id"].includes(err.code)) {
          setState({ status: "missing", message: err.message });
        } else {
          setState({ status: "error", message: "Confira sua conexão e tente de novo." });
        }
      }
    }

    function hide() {
      controller?.abort();
      setState({ status: "loading" });
    }
    function onVisibility() {
      if (document.visibilityState === "visible") void load();
      else hide();
    }
    if (document.visibilityState === "visible") void load();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", hide);
    };
  }, [ticketId, revision]);

  useEffect(() => {
    if (state.status === "error" || (state.status === "ready" && state.qrError)) {
      shake(retryRef.current);
    }
  }, [state]);

  const siblings = state.status === "ready" ? state.data.siblings : [];
  const index = siblings.findIndex((s) => s.ticketId === ticketId);
  const prevId = siblings[index - 1]?.ticketId;
  const nextId = siblings[index + 1]?.ticketId;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowLeft" && prevId) router.replace(ticketHref(prevId));
      if (e.key === "ArrowRight" && nextId) router.replace(ticketHref(nextId));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prevId, nextId, router]);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      pop(codeRef.current);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      shake(codeRef.current);
    }
  };
  const retry = () => setRevision((n) => n + 1);

  if (state.status !== "ready") {
    return (
      <SiteShell backHref="/perfil" backLabel="Voltar" width="narrow">
        {state.status === "loading" ? (
          <div className={styles.skeleton} role="status" aria-busy="true" aria-label="Carregando ingresso">
            <span className={styles.skelHero} />
            <span className={styles.skelQr} />
          </div>
        ) : (
          <div className={styles.statePanel} role="alert">
            <span className={styles.stateIcon}><AlertCircleIcon width={22} height={22} /></span>
            <h1 className={styles.stateTitle}>
              {state.status === "missing" ? "Ingresso não encontrado" : "Não deu para abrir o ingresso"}
            </h1>
            <p className={styles.stateText}>{state.message}</p>
            {state.status === "error" ? (
              <button ref={retryRef} type="button" className={styles.primaryBtn} onClick={retry}>
                Tentar de novo
              </button>
            ) : (
              <Link href="/perfil" replace className={styles.primaryBtn}>Ver meus ingressos</Link>
            )}
          </div>
        )}
      </SiteShell>
    );
  }

  const { event, ticket, isExample } = state.data;
  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const warning = eventWarning(event.status);
  const eligible = canShowQr(event, ticket);
  const { qr, qrError } = state;
  const { shortCode } = ticket;

  return (
    <SiteShell backHref="/perfil" backLabel="Voltar" width="narrow">
      <article className={styles.ticket}>
        <header className={styles.hero}>
          {event.coverUrl && <img src={event.coverUrl} alt="" className={styles.cover} />}
          <div className={styles.heroText}>
            {(isExample || event.ageRating) && (
              <div className={styles.heroTags}>
                {isExample && <span className={styles.tag}>Exemplo</span>}
                {event.ageRating && <span className={styles.tag}>{event.ageRating}</span>}
              </div>
            )}
            <h1 className={styles.eventName}>{event.name}</h1>
          </div>
        </header>

        <dl className={styles.facts}>
          <div className={!ticket.batchLabel && !ticket.deadline ? styles.factWide : undefined}>
            <dt>Ingresso</dt>
            <dd className={styles.withBand}>
              {ticket.color && (
                <img src={`/assets/ingressos/ingresso-${ticket.color}.svg`} alt="" width={22} height={22} />
              )}
              {ticket.ticketName}
            </dd>
          </div>
          {ticket.batchLabel && <div><dt>Lote</dt><dd>{ticket.batchLabel}</dd></div>}
          {ticket.deadline && (
            <div>
              <dt>Entrada até</dt>
              <dd><time dateTime={ticket.deadline}>{formatEventSchedule(ticket.deadline).short}</time></dd>
            </div>
          )}
          <div>
            <dt>Data</dt>
            <dd>{schedule.day}</dd>
          </div>
          <div>
            <dt>Horário de Brasília</dt>
            <dd>{schedule.time}</dd>
          </div>
          <div className={styles.factWide}>
            <dt>Local</dt>
            <dd>
              {event.venueName}
              <span className={styles.address}>{event.venueAddress}</span>
              {event.mapsUrl && (
                <a href={event.mapsUrl} target="_blank" rel="noopener noreferrer" className={styles.mapsLink}>
                  Como chegar <ArrowUpRightIcon />
                </a>
              )}
            </dd>
          </div>
        </dl>

        <div className={styles.perforation} aria-hidden="true" />

        <div className={styles.stub} aria-live="polite">
          {!eligible ? (
            <div className={styles.voided}>
              {warning && <p className={styles.eventWarning}>{warning}</p>}
              <p className={styles.voidedTitle}>
                {ticket.status !== "valid" ? ticketLabels[ticket.status]
                  : event.status === "finished" ? "Evento encerrado" : "Entrada indisponível"}
              </p>
              <p className={styles.voidedText}>
                {ticket.status === "used" && ticket.usedAt
                  ? `Entrada em ${formatDateShort(ticket.usedAt)} às ${formatTime(ticket.usedAt)} (Brasília)`
                  : "Este ingresso não permite a entrada."}
              </p>
            </div>
          ) : (
            <>
              {ticket.status === "refund_requested" && (
                <p className={styles.refund}>Estorno solicitado. Aguardando decisão.</p>
              )}
              {qrError ? (
                <div className={styles.qrError} role="alert">
                  <p>{qrError}</p>
                  <button ref={retryRef} type="button" className={styles.primaryBtn} onClick={retry}>
                    Tentar de novo
                  </button>
                </div>
              ) : (
                <div className={styles.qrPlate}>
                  {qr ? (
                    <img src={qr} alt="QR Code de entrada" className={styles.qr} width={280} height={280} />
                  ) : (
                    <span className={styles.qrLoading} role="status" aria-label="Carregando QR Code" />
                  )}
                </div>
              )}
              {isExample && <p className={styles.exampleNote}>Exemplo — este QR Code não vale para entrada.</p>}
              {shortCode && (
                <button ref={codeRef} type="button" className={styles.code}
                  onClick={() => void copyCode(shortCode)} aria-label={`Copiar código ${shortCode}`}>
                  {shortCode}
                  {copied ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
                </button>
              )}
            </>
          )}

          {ticket.holderName && (
            <div className={styles.holder}>
              <span className={styles.holderName}>{ticket.holderName}</span>
              {ticket.holderCpfMasked && <span className={styles.holderCpf}>CPF {ticket.holderCpfMasked}</span>}
            </div>
          )}
        </div>
      </article>

      {siblings.length > 1 && (
        <nav className={styles.pager} aria-label="Outros ingressos deste evento">
          {prevId ? (
            <Link href={ticketHref(prevId)} replace className={styles.pagerBtn} aria-label="Ingresso anterior">
              <ArrowLeftIcon width={16} height={16} />
            </Link>
          ) : (
            <span className={styles.pagerBtn} aria-hidden="true" data-off />
          )}
          <span className={styles.pagerLabel}>Ingresso {index + 1} de {siblings.length}</span>
          {nextId ? (
            <Link href={ticketHref(nextId)} replace className={styles.pagerBtn} aria-label="Próximo ingresso">
              <ChevronRightIcon width={16} height={16} />
            </Link>
          ) : (
            <span className={styles.pagerBtn} aria-hidden="true" data-off />
          )}
        </nav>
      )}

      {eligible && ticket.entryNotes && <p className={styles.notes}>{ticket.entryNotes}</p>}
      {ticket.orderId && <p className={styles.order}>Pedido {ticket.orderId.toUpperCase()}</p>}
    </SiteShell>
  );
}
