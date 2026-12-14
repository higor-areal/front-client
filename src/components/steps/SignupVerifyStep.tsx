"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  sendVerificationCode,
  verifyCode,
  type AuthChannel,
  type EventContextSummary,
} from "@/lib/auth-api";
import {
  buildFlowHref,
  readAuthDraft,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { AlertCircleIcon, SpinnerIcon } from "../Icons";
import {
  CodeInput,
  createEmptySlots,
  isSlotsComplete,
  joinSlots,
} from "../CodeInput";
import { AuthShell, ContactChip } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface SignupVerifyStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

export function SignupVerifyStep({
  eventContext,
  query,
}: SignupVerifyStepProps) {
  const router = useRouter();

  const [ready, setReady] = useState(false);
  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [contact, setContact] = useState("");

  const [codeSlots, setCodeSlots] = useState<string[]>(() =>
    createEmptySlots(6),
  );
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(30);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (draft.contact) {
      setChannel(draft.channel);
      setContact(draft.contact);
      setReady(true);
      return;
    }

    if (eventContext?.isExample) {
      setChannel("whatsapp");
      setContact("(11) 98421-3300");
      writeAuthDraft({
        channel: "whatsapp",
        contact: "(11) 98421-3300",
      });
      setReady(true);
      return;
    }

    router.replace(buildFlowHref("/entrar", query));
  }, [eventContext?.isExample, query, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const entryHref = buildFlowHref("/entrar", query);
  const displayContact =
    channel === "whatsapp" ? `+55 ${contact}` : contact;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setCodeError(null);
    setFormError(null);

    if (!isSlotsComplete(codeSlots)) {
      setCodeError("Digite os 6 dígitos do código enviado.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyCode({
        channel,
        identifier: contact,
        code: joinSlots(codeSlots),
        purpose: "signup",
      });

      writeAuthDraft({
        verified: result.verified,
        verificationToken: result.verificationToken,
      });

      router.push(buildFlowHref("/cadastro/nome", query));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Código inválido ou expirado. Tente novamente.",
      );
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || submitting) return;
    setResending(true);
    setFormError(null);
    try {
      await sendVerificationCode({
        channel,
        identifier: contact,
        purpose: "signup",
      });
      setCooldown(30);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível reenviar o código agora.",
      );
    } finally {
      setResending(false);
    }
  };

  if (!ready) return null;

  return (
    <AuthShell
      eventContext={eventContext}
      query={query}
      backHref={entryHref}
      stepProgress={{ current: 1, total: 3 }}
    >
      <h1 className={styles.heading}>
        {channel === "whatsapp"
          ? "Confirme seu WhatsApp"
          : "Confirme seu e-mail"}
      </h1>
      <p className={styles.subtitle}>
        Enviamos um código de 6 dígitos para confirmar seu contato antes de
        criar sua conta.
      </p>

      <ContactChip
        displayValue={displayContact}
        editHref={entryHref}
        actionLabel="Corrigir"
      />

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className={styles.alertError} role="alert">
            <AlertCircleIcon className={styles.alertIcon} />
            <span>{formError}</span>
          </div>
        )}

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label htmlFor="verify-code-0" className={styles.label}>
              Código de 6 dígitos
            </label>
          </div>

          <CodeInput
            idPrefix="verify-code"
            length={6}
            slots={codeSlots}
            onChange={(next) => {
              setCodeSlots(next);
              if (codeError) setCodeError(null);
              if (formError) setFormError(null);
            }}
            masked={false}
            disabled={submitting}
            hasError={Boolean(codeError)}
            describedBy={codeError ? "verify-code-error" : undefined}
            autoFocusFirst
            autoComplete="one-time-code"
            labelPrefix="Código de verificação"
          />

          {codeError && (
            <p id="verify-code-error" className={styles.fieldError}>
              {codeError}
            </p>
          )}
        </div>

        <button
          type="submit"
          className={styles.primaryBtn}
          disabled={submitting}
        >
          {submitting && <SpinnerIcon className={styles.spinner} />}
          <span>Confirmar código</span>
        </button>
      </form>

      <div className={styles.resendRow}>
        Não recebeu?
        <button
          type="button"
          className={styles.resendBtn}
          disabled={cooldown > 0 || resending || submitting}
          onClick={handleResend}
        >
          {resending
            ? "Enviando..."
            : cooldown > 0
              ? `Reenviar em ${cooldown}s`
              : "Reenviar código"}
        </button>
      </div>
    </AuthShell>
  );
}
