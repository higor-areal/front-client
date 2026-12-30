"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CalendarIcon, ClockIcon, CloseIcon, SpinnerIcon, UserIcon } from "@/components/Icons";
import { EXAMPLE_CUSTOMER, isAccountPreview, loginIfExpired, markGuestNoticeSeen } from "@/lib/account-api";
import { AuthApiError, getSessionFirstName } from "@/lib/customer-auth";
import { formatDateShort, formatEventSchedule, formatTime, getEvent } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import type { GuestNotice } from "@/lib/tickets";
import styles from "./InviteSheet.module.css";

type Action = "view" | "dismiss" | "close";

interface Props {
  notice: GuestNotice;
  coverUrl?: string;
  onAdvance: (dismissed: boolean) => void;
  onFinish: (action: Action | "refresh") => void;
}

// O mesmo envelope do botão se abre na capa do convite.
export function InvitationArt() {
  return (
    <svg className={styles.art} viewBox="0 0 140 112" aria-hidden="true" fill="none">
      <path d="M21 57 65 25q5-4 10 0l44 32v40a7 7 0 0 1-7 7H28a7 7 0 0 1-7-7Z"
        fill="var(--bg-input)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <g className={styles.pass}>
        <path d="M35 18a5 5 0 0 1 5-5h66a5 5 0 0 1 5 5v12a6 6 0 0 0 0 12v12a5 5 0 0 1-5 5H40a5 5 0 0 1-5-5V42a6 6 0 0 0 0-12Z"
          fill="var(--accent-primary)" />
        <path d="M87 14v44" stroke="var(--accent-ink)" strokeWidth="1.5" strokeDasharray="3 3" />
        <path d="M61 21c1.6 9.3 5.7 13.4 15 15-9.3 1.6-13.4 5.7-15 15-1.6-9.3-5.7-13.4-15-15 9.3-1.6 13.4-5.7 15-15Z"
          fill="var(--accent-ink)" />
        <path d="M94 23h9m-9 4h9m-9 3h9m-9 6h9m-9 7h9m-9 5h9" stroke="var(--accent-ink)" strokeWidth="2" />
        <path d="M94 39h9m-9 12h9" stroke="var(--accent-ink)" />
      </g>
      <path d="M21 56 70 82l49-26v41a7 7 0 0 1-7 7H28a7 7 0 0 1-7-7Z"
        fill="var(--border-default)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <path d="m24 102 42-25q4-2 8 0l42 25q-2 2-5 2H29q-3 0-5-2Z"
        fill="var(--bg-subtle)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <g className={styles.sparks} fill="var(--accent-primary)">
        <path d="M14 19q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11ZM124 4q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8ZM130 61q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9Z" />
        <circle cx="6" cy="52" r="2" />
        <circle cx="46" cy="9" r="2" />
        <circle cx="125" cy="40" r="2" />
      </g>
    </svg>
  );
}

// Distribuição fixa, com arcos de alturas e rotações diferentes a cada lado.
const confetti = Array.from({ length: 32 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  return {
    "--x": `${side * (30 + (i * 43) % 162)}px`,
    "--y": `${-54 - (i * 31) % 105}px`,
    "--turn": `${side * (120 + (i * 53) % 270)}deg`,
    "--delay": `${330 + (i * 19) % 160}ms`,
  } as CSSProperties;
});

function InvitationCover({ event, coverUrl }: { event: GuestNotice["event"]; coverUrl?: string }) {
  const [image, setImage] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const src = coverUrl ?? image;
  useEffect(() => {
    if (coverUrl) return;
    let active = true;
    // O aviso não inclui a foto. Quando o evento não está na página, buscar
    // apenas o catálogo público dele, sem atrasar a abertura do convite.
    getEvent(event.slug).then((details) => {
      if (active && details?.slug === event.slug) {
        setImage(details.coverUrl ?? details.coverMobileUrl);
      }
    }).catch(() => { /* O envelope também funciona sem capa. */ });
    return () => { active = false; };
  }, [event.slug, coverUrl]);

  return (
    <div className={styles.cover} aria-hidden="true">
      {src && failed !== src && (
        <img src={src} alt="" fetchPriority="high" onError={() => setFailed(src)} />
      )}
      <div className={styles.burst}>
        {confetti.map((style, i) => <i key={i} style={style} />)}
      </div>
      <InvitationArt />
    </div>
  );
}

export function InviteSheet({ notice, coverUrl, onAdvance, onFinish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState(false);
  const { event, promoter_name, quantity, entry_deadline_at } = notice;
  const name = isAccountPreview ? EXAMPLE_CUSTOMER.split(" ")[0] : getSessionFirstName();
  const schedule = formatEventSchedule(event.starts_at);

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    sheet.showModal();
    title.current?.focus({ preventScroll: true });
    return () => sheet.close();
  }, []);

  async function finish(action: Action, button?: HTMLButtonElement) {
    const sheet = dialog.current;
    if (!sheet || pending) return;
    setPending(action);
    setError(false);
    let refresh = false;
    try {
      await markGuestNoticeSeen(notice);
      pop(button);
    } catch (err) {
      if (!sheet.isConnected) return;
      if (err instanceof AuthApiError && err.status === 401) {
        if (action === "view" && loginIfExpired(err, "/perfil")) return;
        refresh = true;
      } else if (err instanceof AuthApiError && err.code === "guest_notice_not_found") {
        refresh = true;
      } else if (action === "dismiss") {
        shake(button);
        setError(true);
        setPending(null);
        return;
      }
    }
    if (!sheet.isConnected) return;
    // Trocar o resumo sob o fundo escurecido antes de revelar a página.
    onAdvance(!refresh && action === "dismiss");
    sheet.dataset.closing = "true";
    await Promise.allSettled(sheet.getAnimations().map((animation) => animation.finished));
    if (!sheet.isConnected) return;
    sheet.close();
    onFinish(refresh ? "refresh" : action);
  }

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-labelledby="convite-titulo"
      aria-describedby="convite-mensagem convite-evento"
      onCancel={(e) => {
        e.preventDefault();
        void finish("close");
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) void finish("close");
      }}
    >
      <div className={styles.paper}>
        <div className={styles.body}>
          <div className={styles.hero}>
            <InvitationCover event={event} coverUrl={coverUrl} />
            {isAccountPreview && <span className={styles.example}>Exemplo</span>}
            <button type="button" className={styles.close} aria-label="Fechar convite"
              disabled={!!pending} onClick={() => void finish("close")}>
              <CloseIcon width={20} height={20} />
            </button>
          </div>
          <div className={styles.greeting}>
            <h2 ref={title} tabIndex={-1} id="convite-titulo">
              {name ? `Parabéns, ${name}!` : "Parabéns!"}
            </h2>
            <p id="convite-mensagem">
              Você acabou de ganhar{" "}
              <strong>{quantity === 1 ? "1 ingresso" : `${quantity} ingressos`}</strong>.
              <br />Te esperamos lá!
            </p>
          </div>
          <div className={styles.perforation} aria-hidden="true" />
          <div className={styles.event} id="convite-evento">
            <h3>{event.name}</h3>
            <p>
              <CalendarIcon width={17} height={17} />
              <time dateTime={event.starts_at}>{schedule.day} às {schedule.time}</time>
            </p>
            <p>
              <ClockIcon width={17} height={17} />
              <span>
                Entrada até{" "}
                <time dateTime={entry_deadline_at}>
                  {formatTime(entry_deadline_at)} de {formatDateShort(entry_deadline_at)}
                </time>{" "}
                (Brasília)
              </span>
            </p>
            <p>
              <UserIcon width={17} height={17} />
              <span>Convite de {promoter_name}</span>
            </p>
          </div>
        </div>
        <div className={styles.actions} aria-busy={!!pending}>
          {error && <p role="alert">Não foi possível fechar o aviso. Tente de novo.</p>}
          <button type="button" className={styles.view} disabled={!!pending}
            onClick={(e) => void finish("view", e.currentTarget)}>
            {pending === "view" && <SpinnerIcon className={styles.spin} />}
            Ver ingressos
          </button>
          <button type="button" className={styles.dismiss} disabled={!!pending}
            onClick={(e) => void finish("dismiss", e.currentTarget)}>
            {pending === "dismiss" && <SpinnerIcon className={styles.spin} />}
            Vou perder esse
          </button>
        </div>
      </div>
    </dialog>
  );
}
