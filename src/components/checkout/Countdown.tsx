"use client";

import { useRef } from "react";
import { ClockIcon } from "@/components/Icons";
import styles from "./Countdown.module.css";

/** One digit that rolls up when its value changes (odometer style). */
function RollDigit({ value }: { value: string }) {
  const state = useRef({ cur: value, prev: null as string | null, n: 0 });
  if (state.current.cur !== value) {
    state.current = {
      cur: value,
      prev: state.current.cur,
      n: state.current.n + 1,
    };
  }
  const { cur, prev, n } = state.current;
  return (
    <span className={styles.slot}>
      {prev !== null && (
        <span key={`p${n}`} className={`${styles.digit} ${styles.out}`} aria-hidden="true">
          {prev}
        </span>
      )}
      <span key={`c${n}`} className={`${styles.digit} ${n > 0 ? styles.in : ""}`}>
        {cur}
      </span>
    </span>
  );
}

interface CountdownProps {
  remainingMs: number;
  label: string;
}

export function Countdown({ remainingMs, label }: CountdownProps) {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const m = String(Math.floor(totalSec / 60));
  const s = String(totalSec % 60).padStart(2, "0");
  const urgent = remainingMs < 60_000;

  return (
    <span
      className={[styles.timer, urgent ? styles.urgent : ""].filter(Boolean).join(" ")}
      role="timer"
      aria-label={`${label}: ${m} minutos e ${s} segundos restantes`}
    >
      <ClockIcon className={styles.icon} />
      <span className={styles.label}>{label}</span>
      <span className={styles.digits} aria-hidden="true">
        {m.split("").map((d, i) => (
          <RollDigit key={`m${m.length - i}`} value={d} />
        ))}
        <span className={styles.colon}>:</span>
        <RollDigit value={s[0]} />
        <RollDigit value={s[1]} />
      </span>
    </span>
  );
}
