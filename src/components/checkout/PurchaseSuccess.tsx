"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { VolumeIcon, VolumeOffIcon } from "@/components/Icons";
import { pop } from "@/lib/feedback";
import styles from "./PurchaseSuccess.module.css";

const SOUND_KEY = "il_success_sound_v1";

/* ---------- audio ---------- */

type AudioCtor = typeof AudioContext;

function getAudioContext(ref: { current: AudioContext | null }) {
  if (typeof window === "undefined") return null;
  if (!ref.current) {
    const Ctor: AudioCtor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return null;
    ref.current = new Ctor();
  }
  if (ref.current.state === "suspended") ref.current.resume().catch(() => {});
  return ref.current;
}

/** Ascending major arpeggio (C5 → E5 → G5 → C6), soft triangle voice. */
function playChord(ctx: AudioContext) {
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const start = now + i * 0.085;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.58);
  });
}

function vibrate(pattern: number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Blocked vibration is fine: the feedback stays visual.
  }
}

/* ---------- particles ---------- */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
}

/* Monochrome burst; success green appears only on a few sparks. */
const NEUTRALS = ["#fafafa", "#e4e4e7", "#a1a1aa", "#d4d4d8"];
const SUCCESS = "#4ade80";

function spawnBurst(cx: number, cy: number): Particle[] {
  const count = 72;
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
    const speed = 2.4 + Math.random() * 6.4;
    return {
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - Math.random() * 1.6,
      size: 1.6 + Math.random() * 2.8,
      color:
        i % 6 === 0 ? SUCCESS : NEUTRALS[Math.floor(Math.random() * NEUTRALS.length)],
      alpha: 1,
      decay: 0.012 + Math.random() * 0.014,
    };
  });
}

/* ---------- component ---------- */

export function PurchaseSuccess({ ticketCount }: { ticketCount: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const soundBtnRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const [soundOn, setSoundOn] = useState(false);

  const plural = ticketCount > 1;

  /* The celebration: badge, rings and copy run in CSS; the burst runs here. */
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    vibrate([20, 40, 35]);

    let wantsSound = false;
    try {
      wantsSound = window.localStorage.getItem(SOUND_KEY) === "on";
    } catch {}
    setSoundOn(wantsSound);
    if (wantsSound) {
      // Plays when the browser allows it (e.g. right after the card "Pagar" tap).
      const ctx = getAudioContext(audioRef);
      if (ctx) playChord(ctx);
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Burst from the badge centre so it reads as coming out of the check.
    const rect = badgeRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.44;
    let particles = spawnBurst(cx, cy);
    let raf = 0;

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      particles = particles.filter((p) => {
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.09;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) return false;
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        return true;
      });
      ctx.globalAlpha = 1;
      if (particles.length) raf = requestAnimationFrame(tick);
    };
    // Starts as the badge lands, not before it.
    const start = window.setTimeout(() => {
      raf = requestAnimationFrame(tick);
    }, 180);

    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  useEffect(
    () => () => {
      audioRef.current?.close().catch(() => {});
    },
    [],
  );

  const toggleSound = useCallback(() => {
    const next = !soundOn;
    setSoundOn(next);
    pop(soundBtnRef.current);
    try {
      window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {}
    if (next) {
      const ctx = getAudioContext(audioRef);
      if (ctx) playChord(ctx);
    }
  }, [soundOn]);

  return (
    <div className={styles.page}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      <div className={styles.stage}>
        <header className={styles.topBar}>
          <Link href="/" className={styles.brand} aria-label="Ingresso Livre">
            <img src="/brand-icon.svg" alt="" width={22} height={22} />
          </Link>
          <button
            ref={soundBtnRef}
            type="button"
            className={styles.soundBtn}
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? "Silenciar som" : "Ativar som"}
          >
            {soundOn ? <VolumeIcon /> : <VolumeOffIcon />}
            <span aria-hidden="true">{soundOn ? "Som" : "Mudo"}</span>
          </button>
        </header>

        <main className={styles.center}>
          <div ref={badgeRef} className={styles.badgeWrap} aria-hidden="true">
            <span className={styles.ring} />
            <span className={`${styles.ring} ${styles.ringLate}`} />
            <span className={styles.badge}>
              <svg viewBox="0 0 64 64" className={styles.check}>
                <path d="M17 33 27 43 47 22" />
              </svg>
            </span>
          </div>

          <div className={styles.copy}>
            <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
              {plural ? "Ingressos garantidos" : "Ingresso garantido"}
            </h1>
            <p className={styles.subtitle}>
              {plural
                ? `Seus ${ticketCount} ingressos já estão na sua conta.`
                : "Já está disponível na sua conta."}
            </p>
          </div>
        </main>

        <footer className={styles.footer}>
          <Link href="/perfil" className={styles.cta}>
            Ver meus ingressos
          </Link>
        </footer>
      </div>
    </div>
  );
}
