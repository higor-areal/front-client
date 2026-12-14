"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { EventContextSummary } from "@/lib/auth-api";
import {
  buildFlowHref,
  readAuthDraft,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { AuthShell } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface SignupNameStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

export function SignupNameStep({ eventContext, query }: SignupNameStepProps) {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [fullName, setFullName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (draft.contact && draft.verified) {
      setFullName(draft.fullName);
      setReady(true);
      return;
    }

    if (eventContext?.isExample) {
      if (!draft.contact) {
        writeAuthDraft({
          channel: "whatsapp",
          contact: "(11) 98421-3300",
          verified: true,
        });
      }
      setFullName(draft.fullName);
      setReady(true);
      return;
    }

    router.replace(
      buildFlowHref(draft.contact ? "/cadastro/verificar" : "/entrar", query),
    );
  }, [eventContext?.isExample, query, router]);

  const backHref = buildFlowHref("/cadastro/verificar", query);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setNameError(null);

    const cleaned = fullName.trim();
    if (cleaned.length < 2) {
      setNameError("Informe seu nome para identificar seus ingressos.");
      return;
    }

    writeAuthDraft({ fullName: cleaned });
    router.push(buildFlowHref("/cadastro/pin", query));
  };

  if (!ready) return null;

  return (
    <AuthShell
      eventContext={eventContext}
      query={query}
      backHref={backHref}
      stepProgress={{ current: 2, total: 3 }}
    >
      <h1 className={styles.heading}>Qual é o seu nome?</h1>
      <p className={styles.subtitle}>
        Ele aparece nos seus ingressos. CPF e endereço só serão pedidos no
        checkout.
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label htmlFor="signup-name" className={styles.label}>
              Nome completo
            </label>
          </div>
          <div
            className={[
              styles.inputShell,
              nameError ? styles.inputShellError : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              autoFocus
              className={styles.input}
              placeholder="Como aparecerá no ingresso"
              value={fullName}
              aria-invalid={Boolean(nameError) || undefined}
              aria-describedby={nameError ? "signup-name-error" : undefined}
              onChange={(e) => {
                setFullName(e.target.value);
                if (nameError) setNameError(null);
              }}
            />
          </div>
          {nameError && (
            <p id="signup-name-error" className={styles.fieldError}>
              {nameError}
            </p>
          )}
        </div>

        <button type="submit" className={styles.primaryBtn}>
          <span>Continuar</span>
        </button>
      </form>
    </AuthShell>
  );
}
