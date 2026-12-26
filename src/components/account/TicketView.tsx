"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  ChevronRightIcon,
  CopyIcon,
  CheckIcon,
} from "@/components/Icons";
import { SiteShell } from "@/components/site/SiteShell";
import { AccountError, getTicket, type TicketDetail } from "@/lib/account-api";
import { formatEventSchedule, formatTime } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import styles from "./Ticket.module.css";

type State =
  | { status: "loading" }
  | { status: "ready"; data: TicketDetail }
  | { status: "missing"; message: string }
  | { status: "unavailable"; message: string }
  | { status: "error"; message: string };

export function TicketView({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ status: "loading" });
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      setState({ status: "ready", data: await getTicket(ticketId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível abrir o ingresso.";
      if (err instanceof AccountError) {
        if (err.code === "unauthorized") {
          window.location.replace(
            `/entrar?redirect=${encodeURIComponent(`/ingresso/${ticketId}`)}`,
          );
          return;
        }
        if (err.code === "ticket_not_found") return setState({ status: "missing", message });
        if (err.code === "unavailable") return setState({ status: "unavailable", message });
      }
      setState({ status: "error", message });
      shake(retryRef.current);
    }
  }, [ticketId]);

  useEffect(() => {
    void load();
  }, [load]);

  const payload = state.status === "ready" ? state.data.ticket.qrPayload : null;
  useEffect(() => {
    if (!payload) return;
    let alive = true;
    setQr(null);
    QRCode.toDataURL(payload, {
      margin: 1,
      width: 560,
      errorCorrectionLevel: "M",
      color: { dark: "#09090b", light: "#ffffff" },
    })
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [payload]);

  /* Arrow keys step through the event's tickets */
  const siblings = state.status === "ready" ? state.data.siblings : [];
  const index = siblings.findIndex((s) => s.ticketId === ticketId);
  const prevId = index > 0 ? siblings[index - 1].ticketId : null;
  const nextId = index >= 0 && index < siblings.length - 1 ? siblings[index + 1].ticketId : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && prevId) router.replace(`/ingresso/${encodeURIComponent(prevId)}`);
      if (e.key === "ArrowRight" && nextId) router.replace(`/ingresso/${encodeURIComponent(nextId)}`);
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

  if (state.status !== "ready") {
    return (
      <SiteShell backHref="/perfil" backLabel="Meus ingressos" width="narrow">
        {state.status === "loading" && (
          <div className={styles.skeleton} aria-busy="true" aria-label="Carregando ingresso">
            <span className={styles.skelHero} />
            <span className={styles.skelQr} />
          </div>
        )}
        {state.status !== "loading" && (
          <div className={styles.statePanel} role={state.status === "error" ? "alert" : undefined}>
            <span className={styles.stateIcon}>
              <AlertCircleIcon width={22} height={22} />
            </span>
            <h1 className={styles.stateTitle}>
              {state.status === "missing"
                ? "Ingresso não encontrado"
                : state.status === "unavailable"
                  ? "Ingresso ainda indisponível"
                  : "Não deu para abrir o ingresso"}
            </h1>
            <p className={styles.stateText}>{state.message}</p>
            {state.status === "error" ? (
              <button ref={retryRef} type="button" className={styles.primaryBtn} onClick={() => void load()}>
                Tentar de novo
              </button>
            ) : (
              <Link href="/perfil" className={styles.primaryBtn}>
                Ver meus ingressos
              </Link>
            )}
          </div>
        )}
      </SiteShell>
    );
  }

  const { event, ticket, isExample } = state.data;
  const schedule = formatEventSchedule(event.startsAt, event.endsAt);
  const voided = ticket.status === "cancelled" || ticket.status === "refunded";

  return (
    <SiteShell backHref="/perfil" backLabel="Meus ingressos" width="narrow">
      <h1 className={styles.srOnly}>
        Ingresso {ticket.ticketName} — {event.name}
      </h1>

      <article
        className={[styles.ticket, ticket.status !== "valid" ? styles.ticketOff : ""].join(" ")}
        aria-label={`Ingresso ${ticket.ticketName}, ${event.name}`}
      >
        <header className={styles.hero}>
          {event.coverUrl && <img src={event.coverUrl} alt="" className={styles.cover} />}
          <div className={styles.heroText}>
            <div className={styles.heroTags}>
              {isExample && <span className={styles.tag}>Exemplo</span>}
              {event.ageRating && <span className={styles.tag}>{event.ageRating}</span>}
            </div>
            <p className={styles.eventName}>{event.name}</p>
          </div>
        </header>

        <dl className={styles.facts}>
          <div>
            <dt>Ingresso</dt>
            <dd className={styles.withBand}>
              <img
                src={`/assets/ingressos/ingresso-${ticket.color ?? "azul"}.svg`}
                alt=""
                width={22}
                height={22}
              />
              {ticket.ticketName}
            </dd>
          </div>
          <div>
            <dt>Lote</dt>
            <dd>{ticket.batchLabel}</dd>
          </div>
          <div>
            <dt>Data</dt>
            <dd>{schedule.day}</dd>
          </div>
          <div>
            <dt>Horário</dt>
            <dd>{schedule.time}</dd>
          </div>
          <div className={styles.factWide}>
            <dt>Local</dt>
            <dd>
              {event.venueName}
              <span className={styles.address}>{event.venueAddress}</span>
              {event.mapsUrl && (
                <a href={event.mapsUrl} target="_blank" rel="noopener noreferrer" className={styles.mapsLink}>
                  Como chegar
                  <ArrowUpRightIcon />
                </a>
              )}
            </dd>
          </div>
        </dl>

        <div className={styles.perforation} aria-hidden="true" />

        <div className={styles.stub}>
          {voided ? (
            <div className={styles.voided}>
              <p className={styles.voidedTitle}>
                {ticket.status === "cancelled" ? "Ingresso cancelado" : "Ingresso reembolsado"}
              </p>
              <p className={styles.voidedText}>Este ingresso não vale mais para entrada.</p>
            </div>
          ) : (
            <>
              <div className={styles.qrPlate}>
                {qr ? (
                  <img src={qr} alt="QR Code de entrada" className={styles.qr} width={280} height={280} />
                ) : (
                  <span className={styles.qrLoading} aria-label="Gerando QR Code" />
                )}
                {ticket.status === "used" && (
                  <span className={styles.usedStamp}>
                    Usado{ticket.usedAt ? ` às ${formatTime(ticket.usedAt)}` : ""}
                  </span>
                )}
              </div>
              {isExample && (
                <p className={styles.exampleNote}>Exemplo — este QR Code não vale para entrada.</p>
              )}
              <button
                ref={codeRef}
                type="button"
                className={styles.code}
                onClick={() => void copyCode(ticket.shortCode)}
                aria-label={`Código do ingresso ${ticket.shortCode}. Copiar`}
              >
                {ticket.shortCode}
                {copied ? <CheckIcon width={14} height={14} /> : <CopyIcon width={14} height={14} />}
              </button>
            </>
          )}

          <div className={styles.holder}>
            <span className={styles.holderName}>{ticket.holderName}</span>
            {ticket.holderCpfMasked && (
              <span className={styles.holderCpf}>CPF {ticket.holderCpfMasked}</span>
            )}
          </div>
        </div>
      </article>

      {siblings.length > 1 && (
        <nav className={styles.pager} aria-label="Outros ingressos deste evento">
          {prevId ? (
            <Link href={`/ingresso/${encodeURIComponent(prevId)}`} replace className={styles.pagerBtn} aria-label="Ingresso anterior">
              <ArrowLeftIcon width={16} height={16} />
            </Link>
          ) : (
            <span className={styles.pagerBtn} aria-hidden="true" data-off />
          )}
          <span className={styles.pagerLabel}>
            Ingresso {index + 1} de {siblings.length}
          </span>
          {nextId ? (
            <Link href={`/ingresso/${encodeURIComponent(nextId)}`} replace className={styles.pagerBtn} aria-label="Próximo ingresso">
              <ChevronRightIcon width={16} height={16} />
            </Link>
          ) : (
            <span className={styles.pagerBtn} aria-hidden="true" data-off />
          )}
        </nav>
      )}

      {ticket.entryNotes && ticket.status === "valid" && (
        <p className={styles.notes}>{ticket.entryNotes}</p>
      )}

      <p className={styles.order}>Pedido {ticket.orderId.toUpperCase()}</p>
    </SiteShell>
  );
}
