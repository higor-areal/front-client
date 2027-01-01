"use client";

import { useEffect, useRef } from "react";

export type ConfettiMode = "cannons" | "shower" | "burst" | "celebrate";
export type ConfettiPalette = "mono" | "festive";

interface Props {
  mode: ConfettiMode;
  palette: ConfettiPalette;
  /** Incrementar para disparar uma nova onda de confetes. */
  trigger: number;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  alpha: number;
  gravity: number;
  drag: number;
  shape: "rect" | "circle";
}

const PALETTES: Record<ConfettiPalette, string[]> = {
  mono: ["#ffffff", "#f4f4f5", "#d4d4d8", "#a1a1aa", "#e4e4e7"],
  festive: ["#fafafa", "#4ade80", "#fbbf24", "#f87171", "#60a5fa", "#e4e4e7"],
};

/**
 * Motor leve de confetes em 2D Canvas (DPR <= 2, ~60 partículas).
 * Encerra o loop automaticamente ao terminar a queda (0% CPU ocioso).
 */
export function ConfettiCanvas({ mode, palette, trigger, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (trigger <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = PALETTES[palette];
    const particles: Particle[] = [];
    const count = mode === "celebrate" ? 64 : mode === "shower" ? 60 : 54;

    for (let i = 0; i < count; i++) {
      const color = colors[i % colors.length];
      const shape = i % 5 === 0 ? "circle" : "rect";
      const w = shape === "circle" ? 4 + Math.random() * 3.5 : 5 + Math.random() * 5;
      const h = shape === "circle" ? w : 8 + Math.random() * 7;

      let x = width / 2;
      let y = height * 0.42;
      let vx = 0;
      let vy = 0;
      let gravity = 0.25;
      let drag = 0.978;

      if (mode === "celebrate") {
        // Metade explode das laterais em arco; metade cai suavemente do topo.
        if (i < 34) {
          const left = i % 2 === 0;
          x = left ? width * 0.06 : width * 0.94;
          y = height * 0.62;
          const speed = 10 + Math.random() * 8.5;
          const spreadAngle = left
            ? (-Math.PI * 0.34) + (Math.random() - 0.5) * 0.48
            : (-Math.PI * 0.66) + (Math.random() - 0.5) * 0.48;
          vx = Math.cos(spreadAngle) * speed;
          vy = Math.sin(spreadAngle) * speed - 1.8;
          gravity = 0.24;
          drag = 0.978;
        } else {
          x = Math.random() * width;
          y = -18 - Math.random() * height * 0.32;
          vx = (Math.random() - 0.5) * 2.2;
          vy = 2.4 + Math.random() * 3.2;
          gravity = 0.08;
          drag = 0.994;
        }
      } else if (mode === "cannons") {
        const left = i % 2 === 0;
        x = left ? width * 0.08 : width * 0.92;
        y = height * 0.68;
        const speed = 10 + Math.random() * 9;
        const spreadAngle = left
          ? (-Math.PI * 0.34) + (Math.random() - 0.5) * 0.5
          : (-Math.PI * 0.66) + (Math.random() - 0.5) * 0.5;
        vx = Math.cos(spreadAngle) * speed;
        vy = Math.sin(spreadAngle) * speed - 2;
      } else if (mode === "shower") {
        x = Math.random() * width;
        y = -20 - Math.random() * height * 0.35;
        vx = (Math.random() - 0.5) * 2.6;
        vy = 2.4 + Math.random() * 3.8;
        gravity = 0.085;
        drag = 0.994;
      } else {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 4.5 + Math.random() * 11;
        x = width * 0.5;
        y = height * 0.4;
        vx = Math.cos(angle) * speed;
        vy = Math.sin(angle) * speed - 4.2;
      }

      particles.push({
        x,
        y,
        vx,
        vy,
        w,
        h,
        color,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.22,
        tilt: Math.random() * Math.PI,
        tiltSpeed: 0.08 + Math.random() * 0.12,
        alpha: 1,
        gravity,
        drag,
        shape,
      });
    }

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 16.667, 2.2);
      lastTime = now;
      const elapsed = now - startTime;

      ctx.clearRect(0, 0, width, height);

      let alive = 0;

      for (const p of particles) {
        p.vx *= Math.pow(p.drag, dt);
        p.vy = p.vy * Math.pow(p.drag, dt) + p.gravity * dt;
        p.x += p.vx * dt + Math.sin(p.tilt) * 0.55 * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        p.tilt += p.tiltSpeed * dt;

        if (elapsed > 1800) {
          p.alpha = Math.max(0, p.alpha - 0.022 * dt);
        }

        if (p.alpha <= 0.01 || p.y > height + 40) continue;
        alive++;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;

        if (p.shape === "circle") {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const flutter = Math.max(0.22, Math.abs(Math.cos(p.tilt)));
          ctx.fillRect(-p.w / 2, (-p.h * flutter) / 2, p.w, p.h * flutter);
        }
        ctx.restore();
      }

      if (alive > 0 && elapsed < 3600) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [mode, palette, trigger]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
