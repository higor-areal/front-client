"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { EventContextSummary } from "@/lib/auth-api";
import {
  buildFlowHref,
  consumePostAuthReturn,
  hasAuthDone,
  readAuthDraft,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { formatCpf, isValidCpf } from "@/lib/checkout-api";
import { isAuthLive } from "@/lib/customer-auth";
import { shake } from "@/lib/feedback";
import { navigateBack } from "@/lib/navigation";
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
  const [cpf, setCpf] = useState("");
  const [cpfError, setCpfError] = useState<string | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (isAuthLive && !(draft.contact && draft.challengeId && draft.code)) {
      if (hasAuthDone()) {
        const origin = consumePostAuthReturn();
        if (origin) {
          window.location.replace(origin);
          return;
        }
        navigateBack({ push: (href) => router.replace(href) }, buildFlowHref("/entrar", query));
        return;
      }
      router.replace(buildFlowHref(draft.contact ? "/cadastro/verificar" : "/entrar", query));
      return;
    }
    if (draft.contact && draft.verified) {
      setFullName(draft.fullName);
      setCpf(draft.cpf ? formatCpf(draft.cpf) : "");
      if (draft.nameError) {
        setNameError(draft.nameError);
      }
      if (draft.cpfError) {
        setCpfError(draft.cpfError);
      }
      if (draft.nameError || draft.cpfError) {
        writeAuthDraft({ nameError: undefined, cpfError: undefined });
      }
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
    setCpfError(null);

    const cleaned = fullName.trim().replace(/\s+/g, " ");
    let invalid = false;
    if (cleaned.length < 2 || cleaned.length > 150 || cleaned.split(" ").length < 2) {
      setNameError("Digite nome e sobrenome.");
      shake(document.querySelector("[data-field='name']"));
      invalid = true;
    }
    if (!isValidCpf(cpf)) {
      setCpfError(cpf ? "CPF inválido. Confira os números." : "Digite seu CPF.");
      shake(document.querySelector("[data-field='cpf']"));
      invalid = true;
    }
    if (invalid) return;

    writeAuthDraft({ fullName: cleaned, cpf: cpf.replace(/\D/g, "") });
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
      <h1 className={styles.heading}>Seus dados</h1>
      <p className={styles.subtitle}>
        Nome e CPF como no documento. Vão aparecer nos seus ingressos.
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="signup-name" className={styles.srOnly}>
            Nome completo
          </label>
          <div
            data-field="name"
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
              placeholder="Nome completo"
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

        <div className={styles.field}>
          <label htmlFor="signup-cpf" className={styles.srOnly}>
            CPF
          </label>
          <div
            data-field="cpf"
            className={[styles.inputShell, cpfError ? styles.inputShellError : ""]
              .filter(Boolean)
              .join(" ")}
          >
            <input
              id="signup-cpf"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className={styles.input}
              placeholder="CPF"
              value={cpf}
              aria-invalid={Boolean(cpfError) || undefined}
              aria-describedby={cpfError ? "signup-cpf-error" : undefined}
              onChange={(e) => {
                setCpf(formatCpf(e.target.value));
                if (cpfError) setCpfError(null);
              }}
            />
          </div>
          {cpfError && (
            <p id="signup-cpf-error" className={styles.fieldError}>
              {cpfError}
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
