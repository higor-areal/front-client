"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SpinnerIcon } from "@/components/Icons";
import styles from "./not-found.module.css";

export default function EventError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [attempt, setAttempt] = useState(0);

  const retry = () => {
    setAttempt((n) => n + 1);
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <main className={styles.wrap} role="alert">
      <img src="/brand-icon.png" alt="" width={40} height={40} className={styles.icon} />
      <h1 key={attempt} className={`${styles.title} ${attempt > 0 ? "il-shake" : ""}`}>
        Não foi possível carregar o evento
      </h1>
      <p className={styles.text}>
        Nosso servidor não respondeu agora. Tente de novo em alguns instantes.
      </p>
      <button type="button" className={styles.retryBtn} onClick={retry} aria-busy={pending}>
        {pending ? <SpinnerIcon width={16} height={16} /> : null}
        {pending ? "Tentando…" : "Tentar de novo"}
      </button>
    </main>
  );
}
