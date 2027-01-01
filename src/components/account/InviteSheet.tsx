"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon, SpinnerIcon, UserIcon } from "@/components/Icons";
import { EXAMPLE_CUSTOMER, isAccountPreview, loginIfExpired, markGuestNoticeSeen } from "@/lib/account-api";
import { AuthApiError, getSessionFirstName } from "@/lib/customer-auth";
import { formatDateShort, formatEventSchedule, formatTime } from "@/lib/event-api";
import { pop, shake } from "@/lib/feedback";
import type { GuestNotice } from "@/lib/tickets";
import { ConfettiCanvas } from "./ConfettiCanvas";
import styles from "./InviteSheet.module.css";

type Action = "view" | "dismiss" | "close";

interface Props {
  notice: GuestNotice;
  onAdvance: (dismissed: boolean) => void;
  onFinish: (action: Action | "refresh") => void;
}

type AudioCtor = typeof AudioContext;

/** Acorde curto e alegre (C5 → E5 → G5 → C6), disparado após o 1º frame. */
function playInviteChime(delayMs = 120): () => void {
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
        const now = audio.currentTime + 0.015;
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const start = now + i * 0.055;
          const osc = audio.createOscillator();
          const gain = audio.createGain();
          osc.type = i === 3 ? "sine" : "triangle";
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(i === 3 ? 0.05 : 0.065, start + 0.018);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
          osc.connect(gain).connect(audio.destination);
          osc.start(start);
          osc.stop(start + 0.48);
        });
      };

      if (audio.state === "running") {
        play();
      } else {
        audio.resume().then(() => {
          if (audio.state === "running") play();
        }).catch(() => {
          // Navegador bloqueou áudio automático sem gesto prévio.
        });
      }
    } catch {
      // Áudio indisponível.
    }
  }, delayMs);

  return () => {
    window.clearTimeout(timer);
    ctx?.close().catch(() => {});
  };
}

export function InviteSheet({ notice, onAdvance, onFinish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const passRef = useRef<HTMLElement>(null);
  const [pending, setPending] = useState<Action | null>(null);
  const [error, setError] = useState(false);
  const [confettiTrigger, setConfettiTrigger] = useState(0);

  const { event, promoter_name, quantity, entry_deadline_at } = notice;
  const name = isAccountPreview ? EXAMPLE_CUSTOMER.split(" ")[0] : getSessionFirstName();
  const schedule = formatEventSchedule(event.starts_at);
  const sameDeadlineDay = formatDateShort(entry_deadline_at) === formatDateShort(event.starts_at);
  const deadlineLabel = sameDeadlineDay
    ? formatTime(entry_deadline_at)
    : `${formatTime(entry_deadline_at)} · ${formatDateShort(entry_deadline_at)}`;
  const qtyText = quantity === 1 ? "1 ingresso grátis" : `${quantity} ingressos grátis`;

  useEffect(() => {
    const sheet = dialog.current;
    if (!sheet) return;
    if (!sheet.open) sheet.showModal();
    title.current?.focus({ preventScroll: true });

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (sheet.isConnected) {
          sheet.dataset.state = "open";
          setConfettiTrigger(1);
        }
      });
    });

    const vibTimer = window.setTimeout(() => {
      try {
        navigator.vibrate?.([14, 24, 18]);
      } catch {
        // Vibração indisponível.
      }
    }, 120);
    const stopAudio = playInviteChime(120);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(vibTimer);
      stopAudio();
      delete sheet.dataset.state;
      sheet.close();
    };
  }, []);

  const celebrateAgain = () => {
    setConfettiTrigger((n) => n + 1);
    pop(passRef.current);
    playInviteChime(0);
    try {
      navigator.vibrate?.(12);
    } catch {
      // Sem vibração.
    }
  };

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
      await new Promise((resolve) => window.setTimeout(resolve, 160));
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
    >
      <ConfettiCanvas
        mode="celebrate"
        palette="festive"
        trigger={confettiTrigger}
        className={styles.confettiCanvas}
      />

      <div className={styles.stage}>
        <header className={styles.topBar}>
          <span className={styles.topTag}>
            {isAccountPreview ? "Convite · Exemplo" : "Convite recebido"}
          </span>
          <button
            type="button"
            className={styles.close}
            aria-label="Fechar convite"
            disabled={!!pending}
            onClick={() => void finish("close")}
          >
            <CloseIcon width={18} height={18} />
          </button>
        </header>

        <div className={styles.center}>
          <span className={styles.spotlight} aria-hidden="true" />

          <article
            ref={passRef}
            className={styles.pass}
            onClick={celebrateAgain}
            aria-label={`Convite de ${promoter_name} para ${event.name}`}
          >
            <span className={styles.passSheen} aria-hidden="true" />

            {/* Parte superior do passe (proporção ISO ID-1) */}
            <div className={styles.passTop}>
              <div className={styles.passHeader}>
                <span className={styles.passBadge}>Lista free</span>
                <span className={styles.passQty}>×{quantity}</span>
              </div>

              <div className={styles.passHero}>
                <img
                  src="/brand-icon.svg"
                  alt=""
                  width={44}
                  height={44}
                  className={styles.passLogo}
                />
                <h2 ref={title} tabIndex={-1} id="convite-titulo" className={styles.greeting}>
                  {name ? `Parabéns, ${name}!` : "Parabéns!"}
                </h2>
                <p id="convite-mensagem" className={styles.lead}>
                  Você ganhou <strong>{qtyText}</strong>
                </p>
              </div>
            </div>

            {/* Picote físico com recortes laterais */}
            <div className={styles.passNotch} aria-hidden="true" />

            {/* Canhoto inferior: evento + data + entrada até + promoter */}
            <div className={styles.passBottom} id="convite-evento">
              <h3 className={styles.eventTitle}>{event.name}</h3>

              <dl className={styles.facts}>
                <div className={styles.factCell}>
                  <dt>Data</dt>
                  <dd>
                    <time dateTime={event.starts_at}>{schedule.short}</time>
                  </dd>
                </div>
                <div className={`${styles.factCell} ${styles.factCellRight}`}>
                  <dt>Entrada até</dt>
                  <dd>
                    <time dateTime={entry_deadline_at}>{deadlineLabel}</time>
                  </dd>
                </div>
              </dl>

              <p className={styles.promoter}>
                <UserIcon width={12} height={12} />
                <span>Por {promoter_name}</span>
              </p>
            </div>
          </article>
        </div>

        <footer className={styles.actions} aria-busy={!!pending}>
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
        </footer>
      </div>
    </dialog>
  );
}
