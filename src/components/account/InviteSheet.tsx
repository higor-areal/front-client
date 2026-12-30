"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CalendarIcon, ClockIcon, CloseIcon, SpinnerIcon, UserIcon } from "@/components/Icons";
import { EXAMPLE_CUSTOMER, isAccountPreview, loginIfExpired, markGuestNoticeSeen } from "@/lib/account-api";
import { AuthApiError, getSessionFirstName } from "@/lib/customer-auth";
import { formatDateShort, formatEventSchedule, formatTime } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import { visibleTicketCount, type GuestNotice } from "@/lib/tickets";
import styles from "./InviteSheet.module.css";

type Action = "view" | "dismiss" | "close";

interface Props {
  notice: GuestNotice;
  onAdvance: (dismissed: boolean) => void;
  onFinish: (action: Action | "refresh") => void;
}

/* 14 partículas monocromáticas leves saindo de trás dos ingressos. */
const confetti = Array.from({ length: 14 }, (_, i) => {
  const side = i % 2 ? 1 : -1;
  return {
    "--x": `${side * (32 + (i * 41) % 124)}px`,
    "--y": `${-34 - (i * 23) % 58}px`,
    "--turn": `${side * (75 + (i * 47) % 165)}deg`,
    "--delay": `${140 + (i * 19) % 110}ms`,
  } as CSSProperties;
});

/* Tons pré-calculados para profundidade sem usar CSS filter (mantém 60/120fps). */
const CARD_TONES = ["#ffffff", "#f1f1f5", "#e4e4eb", "#d7d7e0", "#cbcbd4"];

function fanStyle(index: number, count: number): CSSProperties {
  const mid = (count - 1) / 2;
  const d = index - mid;
  const dist = Math.abs(d);

  let rot = -2.5;
  let tx = 0;
  let ty = 0;
  let scale = 1.03;

  if (count === 2) {
    rot = d < 0 ? -8.5 : 6.5;
    tx = d * 34;
    ty = d < 0 ? 4 : -2;
    scale = 1;
  } else if (count === 3) {
    rot = d * 12.5;
    tx = d * 28;
    ty = dist * 8 - 4;
    scale = 0.97;
  } else if (count === 4) {
    rot = d * 10;
    tx = d * 22;
    ty = dist * 6 - 4;
    scale = 0.93;
  } else if (count >= 5) {
    rot = d * 9;
    tx = d * 19;
    ty = d * d * 3 - 5;
    scale = 0.9;
  }

  return {
    "--tx": `${tx}px`,
    "--ty": `${ty}px`,
    "--rot": `${rot}deg`,
    "--scale": `${scale}`,
    "--delay": `${90 + index * 40}ms`,
    zIndex: index + 1,
  } as CSSProperties;
}

const TICKET_PATH =
  "M8 1.5h164a6.5 6.5 0 0 1 6.5 6.5v29.5a6.5 6.5 0 0 0 0 13V80a6.5 6.5 0 0 1-6.5 6.5H8A6.5 6.5 0 0 1 1.5 80V50.5a6.5 6.5 0 0 0 0-13V8A6.5 6.5 0 0 1 8 1.5Z";

/* Um único path para todo o código de barras (leve na GPU). */
const BARCODE_PATH =
  "M143 15h22v2.4h-22ZM143 19.2h22v1h-22ZM143 21.8h22v1.8h-22ZM143 25.2h22v0.9h-22ZM143 27.8h22v2.8h-22ZM143 32.4h22v1.2h-22ZM143 35.3h22v1.9h-22ZM143 39h22v0.9h-22ZM143 41.6h22v2.4h-22ZM143 45.8h22v1h-22ZM143 48.5h22v1.8h-22ZM143 52h22v2.6h-22ZM143 56.4h22v1h-22ZM143 59.2h22v1.8h-22ZM143 62.8h22v0.9h-22ZM143 65.4h22v2.4h-22ZM143 69.6h22v1.4h-22Z";

function TicketModel({ style, depth }: { style: CSSProperties; depth: number }) {
  const fill = CARD_TONES[Math.min(depth, CARD_TONES.length - 1)];

  return (
    <div className={styles.ticket} style={style}>
      <svg className={styles.ticketSvg} viewBox="0 0 180 88" fill="none" aria-hidden="true">
        <path d={TICKET_PATH} fill={fill} stroke="rgba(9, 9, 11, 0.24)" strokeWidth="1" />
        <rect
          x="13"
          y="12"
          width="110"
          height="64"
          rx="2.5"
          stroke="rgba(18, 18, 22, 0.2)"
          strokeWidth="0.9"
        />
        <path
          d="M13 27h110M13 60h110M84 60v16"
          stroke="rgba(18, 18, 22, 0.15)"
          strokeWidth="0.85"
        />
        <rect x="19" y="15.5" width="8" height="8" rx="2" fill="#121215" />
        <g transform="translate(19 15.5) scale(0.0625) rotate(-11 64 66)">
          <ellipse cx="44" cy="67" rx="22" ry="25.5" fill="#fafafa" />
          <circle cx="51" cy="59.5" r="11.2" fill="#121215" />
          <ellipse cx="83" cy="65" rx="24.5" ry="27.5" fill="#fafafa" />
          <circle cx="91" cy="57" r="12.2" fill="#121215" />
        </g>
        <path
          d="M32.3 18.2h29.4a1.3 1.3 0 0 1 0 2.6H32.3a1.3 1.3 0 0 1 0-2.6ZM20.6 36h54.8a1.6 1.6 0 0 1 0 3.2H20.6a1.6 1.6 0 0 1 0-3.2Z"
          fill="rgba(18, 18, 22, 0.78)"
        />
        <path
          d="M20.1 43.5h35.8a1.1 1.1 0 0 1 0 2.2H20.1a1.1 1.1 0 0 1 0-2.2ZM20.1 66.5h25.8a1.1 1.1 0 0 1 0 2.2H20.1a1.1 1.1 0 0 1 0-2.2ZM91.1 66.5h19.8a1.1 1.1 0 0 1 0 2.2H91.1a1.1 1.1 0 0 1 0-2.2Z"
          fill="rgba(18, 18, 22, 0.4)"
        />
        <path
          d="M133 8v72"
          stroke="rgba(18, 18, 22, 0.3)"
          strokeWidth="1"
          strokeDasharray="2.4 2.8"
        />
        <path d={BARCODE_PATH} fill="#141418" />
      </svg>
    </div>
  );
}

function TicketFan({ quantity }: { quantity: number }) {
  const count = visibleTicketCount(quantity);
  return (
    <div className={styles.stage} aria-hidden="true">
      <span className={styles.fanShadow} />
      <div className={styles.burst}>
        {confetti.map((style, i) => <i key={i} style={style} />)}
      </div>
      <div className={styles.fan}>
        {Array.from({ length: count }, (_, i) => (
          <TicketModel key={i} style={fanStyle(i, count)} depth={count - 1 - i} />
        ))}
      </div>
    </div>
  );
}

type AudioCtor = typeof AudioContext;

/** Acorde curto e suave de boas-vindas (C5 → G5 → C6), disparado após o 1º frame. */
function scheduleInviteChime(): () => void {
  if (typeof window === "undefined") return () => {};
  const Ctor: AudioCtor | undefined =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return () => {};

  let ctx: AudioContext | null = null;
  const timer = window.setTimeout(() => {
    try {
      ctx = new Ctor();
      const audio = ctx;
      const play = () => {
        const now = audio.currentTime + 0.02;
        [523.25, 783.99, 1046.5].forEach((freq, i) => {
          const start = now + i * 0.07;
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = i === 2 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(i === 2 ? 0.05 : 0.07, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
          osc.connect(gain).connect(audio.destination);
          osc.start(start);
          osc.stop(start + 0.5);
        });
      };

      if (audio.state === "running") {
        play();
      } else {
        audio.resume().then(() => {
          if (audio.state === "running") play();
        }).catch(() => {
          // Navegador bloqueou áudio automático sem gesto prévio: seguir silencioso.
        });
      }
    } catch {
      // Áudio indisponível.
    }
  }, 140);

  return () => {
    window.clearTimeout(timer);
    ctx?.close().catch(() => {});
  };
}

export function InviteSheet({ notice, onAdvance, onFinish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState(false);
  const { event, promoter_name, quantity, entry_deadline_at } = notice;
  const name = isAccountPreview ? EXAMPLE_CUSTOMER.split(" ")[0] : getSessionFirstName();
  const schedule = formatEventSchedule(event.starts_at);
  const sameDeadlineDay = formatDateShort(entry_deadline_at) === formatDateShort(event.starts_at);
  const deadlineLabel = sameDeadlineDay
    ? formatTime(entry_deadline_at)
    : `${formatTime(entry_deadline_at)} · ${formatDateShort(entry_deadline_at)}`;

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    if (!sheet.open) sheet.showModal();
    title.current?.focus({ preventScroll: true });

    // Garante pintura do estado inicial (opacity 0) antes de iniciar a transição suave.
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (sheet.isConnected) sheet.dataset.state = "open";
      });
    });

    const vibTimer = window.setTimeout(() => {
      try {
        navigator.vibrate?.([12, 28, 18]);
      } catch {
        // Vibração indisponível.
      }
    }, 140);
    const stopAudio = scheduleInviteChime();

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(vibTimer);
      stopAudio();
      delete sheet.dataset.state;
      sheet.close();
    };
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
    onAdvance(!refresh && action === "dismiss");
    sheet.dataset.state = "closing";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      await new Promise((resolve) => window.setTimeout(resolve, 190));
    }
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
            <div className={styles.cover}>
              <TicketFan quantity={quantity} />
            </div>
            {isAccountPreview && <span className={styles.example}>Exemplo</span>}
            <button
              type="button"
              className={styles.close}
              aria-label="Fechar convite"
              disabled={!!pending}
              onClick={() => void finish("close")}
            >
              <CloseIcon width={18} height={18} />
            </button>
          </div>

          <div className={styles.greeting}>
            <h2 ref={title} tabIndex={-1} id="convite-titulo">
              {name ? `Parabéns, ${name}!` : "Parabéns!"}
            </h2>
            <p id="convite-mensagem">
              Você ganhou{" "}
              <strong>{quantity === 1 ? "1 ingresso" : `${quantity} ingressos`}</strong>
            </p>
          </div>

          <hr className={styles.divider} aria-hidden="true" />

          <div className={styles.event} id="convite-evento">
            <h3 className={styles.eventTitle}>{event.name}</h3>

            <ul className={styles.meta}>
              <li>
                <CalendarIcon width={16} height={16} />
                <time dateTime={event.starts_at}>{schedule.short}</time>
              </li>
              <li>
                <ClockIcon width={16} height={16} />
                <span>
                  Entrada até <time dateTime={entry_deadline_at}>{deadlineLabel}</time>
                </span>
              </li>
              <li>
                <UserIcon width={16} height={16} />
                <span>Por {promoter_name}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.actions} aria-busy={!!pending}>
          {error && <p role="alert">Não foi possível fechar o aviso. Tente de novo.</p>}
          <button
            type="button"
            className={styles.view}
            disabled={!!pending}
            onClick={(e) => void finish("view", e.currentTarget)}
          >
            {pending === "view" && <SpinnerIcon className={styles.spin} />}
            Ver ingressos
          </button>
          <button
            type="button"
            className={styles.dismiss}
            disabled={!!pending}
            onClick={(e) => void finish("dismiss", e.currentTarget)}
          >
            {pending === "dismiss" && <SpinnerIcon className={styles.spin} />}
            Vou perder esse
          </button>
        </div>
      </div>
    </dialog>
  );
}
