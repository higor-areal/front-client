"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  sendVerificationCode,
  verifyCode,
  type AuthChannel,
  type EventContextSummary,
} from "@/lib/auth-api";
import {
  buildFlowHref,
  consumePostAuthReturn,
  hasAuthDone,
  readAuthDraft,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import {
  AuthApiError,
  authRequestDeviceCode,
  authRequestSignupCode,
  authVerifyDevice,
  isAuthLive,
} from "@/lib/customer-auth";
import { navigateBack } from "@/lib/navigation";
import { AlertCircleIcon, SpinnerIcon } from "../Icons";
import {
  CodeInput,
  createEmptySlots,
  isSlotsComplete,
  joinSlots,
} from "../CodeInput";
import { AuthShell } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface SignupVerifyStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
  /** "device" = existing account confirming a new phone (real login only). */
  purpose?: "signup" | "device";
}

const RESEND_SECONDS = isAuthLive ? 60 : 30;

export function SignupVerifyStep({
  eventContext,
  query,
  purpose = "signup",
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
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [errorKey, setErrorKey] = useState(0);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (isAuthLive) {
      if (!draft.contact || !draft.challengeId) {
        if (hasAuthDone()) {
          const origin = consumePostAuthReturn();
          if (origin) {
            window.location.replace(origin);
            return;
          }
          navigateBack({ push: (href) => router.replace(href) }, buildFlowHref("/entrar", query));
          return;
        }
        router.replace(buildFlowHref("/entrar", query));
        return;
      }
      setChannel("whatsapp");
      setContact(draft.contact);
      if (draft.codeSentAt === 0) {
        setCooldown(0);
      } else if (draft.codeSentAt) {
        const elapsed = Math.floor((Date.now() - draft.codeSentAt) / 1000);
        setCooldown(Math.max(0, RESEND_SECONDS - elapsed));
      }
      if (draft.codeError) {
        setFormError(draft.codeError);
        setErrorKey((k) => k + 1);
        writeAuthDraft({ codeError: undefined });
      }
      setReady(true);
      return;
    }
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

  const submitCode = async (codeValue: string) => {
    if (submitting) return;
    setCodeError(null);
    setFormError(null);

    if (codeValue.length < 6) {
      setCodeError("Digite os 6 dígitos enviados.");
      return;
    }

    if (isAuthLive) {
      if (purpose === "device") {
        const draft = readAuthDraft();
        if (!draft.challengeId) {
          setFormError("Este código expirou. Peça um novo código.");
          setCooldown(0);
          setErrorKey((k) => k + 1);
          return;
        }
        setSubmitting(true);
        try {
          await authVerifyDevice(contact, draft.challengeId, codeValue);
          writeAuthDraft({
            verified: true,
            mode: undefined,
            challengeId: undefined,
            code: undefined,
            codeError: undefined,
          });
          router.push(buildFlowHref("/entrar/pin", query));
          return;
        } catch (err) {
          const code = err instanceof AuthApiError ? err.code : "";
          setFormError(
            err instanceof Error
              ? err.message
              : "Código inválido ou expirado. Tente novamente.",
          );
          if (
            code === "wrong_device_code" ||
            code === "invalid_code" ||
            code === "device_challenge_closed" ||
            code === "invalid_challenge_id"
          ) {
            setCodeSlots(createEmptySlots(6));
          }
          if (code === "device_challenge_closed" || code === "invalid_challenge_id") {
            setCooldown(0);
          }
          if (err instanceof AuthApiError && err.retryAfter) {
            setCooldown(err.retryAfter);
          }
          setErrorKey((k) => k + 1);
          setSubmitting(false);
          return;
        }
      }
      // Signup: the API checks the code together with the PIN in the last step.
      writeAuthDraft({ code: codeValue, verified: true, codeError: undefined });
      router.push(buildFlowHref("/cadastro/nome", query));
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyCode({
        channel,
        identifier: contact,
        code: codeValue,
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isSlotsComplete(codeSlots)) {
      setCodeError("Digite os 6 dígitos enviados.");
      return;
    }
    void submitCode(joinSlots(codeSlots));
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || submitting) return;
    setResending(true);
    setFormError(null);
    if (isAuthLive) {
      try {
        const { challengeId } =
          purpose === "device"
            ? await authRequestDeviceCode(contact)
            : await authRequestSignupCode(contact);
        writeAuthDraft({ challengeId, code: undefined, codeError: undefined, codeSentAt: Date.now() });
        setCodeSlots(createEmptySlots(6));
        setCooldown(RESEND_SECONDS);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : "Não foi possível reenviar o código agora.");
        if (err instanceof AuthApiError && err.retryAfter) {
          setCooldown(err.retryAfter);
        }
        setErrorKey((k) => k + 1);
      } finally {
        setResending(false);
      }
      return;
    }
    try {
      await sendVerificationCode({
        channel,
        identifier: contact,
        purpose: "signup",
      });
      setCooldown(RESEND_SECONDS);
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
      stepProgress={purpose === "signup" ? { current: 1, total: 3 } : undefined}
    >
      <h1 className={styles.heading}>
        {purpose === "device"
          ? "Confirme que é você"
          : channel === "whatsapp"
            ? "Confirme seu WhatsApp"
            : "Confirme seu e-mail"}
      </h1>
      <p className={styles.contactLine}>
        Código enviado para{" "}
        <span className={styles.contactValue}>{displayContact}</span>
        <span className={styles.contactSep} aria-hidden="true">
          ·
        </span>
        <Link href={entryHref} className={styles.inlineLink}>
          Corrigir
        </Link>
      </p>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {formError && (
          <div key={errorKey} className={styles.alertError} role="alert">
            <AlertCircleIcon className={styles.alertIcon} />
            <span>{formError}</span>
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="verify-code-0" className={styles.srOnly}>
            Código de 6 dígitos
          </label>

          <CodeInput
            key={errorKey}
            idPrefix="verify-code"
            length={6}
            slots={codeSlots}
            onChange={(next) => {
              setCodeSlots(next);
              if (codeError) setCodeError(null);
              if (formError) setFormError(null);
            }}
            onComplete={(code) => {
              void submitCode(code);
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
          <span>Confirmar</span>
        </button>
      </form>

      <div className={styles.utilityRow}>
        <button
          type="button"
          className={styles.utilityBtn}
          disabled={cooldown > 0 || resending || submitting}
          onClick={handleResend}
        >
          {resending
            ? "Enviando..."
            : cooldown > 0
              ? `Reenviar código em ${cooldown}s`
              : "Reenviar código"}
        </button>
      </div>
    </AuthShell>
  );
}
