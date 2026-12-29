"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  loginWithPin,
  type AuthChannel,
  type AuthSuccessResult,
  type EventContextSummary,
} from "@/lib/auth-api";
import {
  buildFlowHref,
  clearAuthDraft,
  consumePostAuthReturn,
  hasAuthDone,
  markAuthDone,
  readAuthDraft,
  readLastEventPath,
  sanitizeRelativeRedirect,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import {
  AuthApiError,
  authLogin,
  authRequestDeviceCode,
  isAuthLive,
} from "@/lib/customer-auth";
import { navigateBack } from "@/lib/navigation";
import {
  AlertCircleIcon,
  EyeIcon,
  EyeOffIcon,
  SpinnerIcon,
} from "../Icons";
import {
  CodeInput,
  createEmptySlots,
  isSlotsComplete,
  joinSlots,
} from "../CodeInput";
import { AuthShell, AuthSuccessPanel } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface LoginPinStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

export function LoginPinStep({ eventContext, query }: LoginPinStepProps) {
  const router = useRouter();
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const [ready, setReady] = useState(false);
  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [contact, setContact] = useState("");

  const [pinSlots, setPinSlots] = useState<string[]>(() => createEmptySlots(4));
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinBlocked, setPinBlocked] = useState(false);
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);
  const [errorKey, setErrorKey] = useState(0);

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
      setContact("(11) 98421-3309");
      setReady(true);
      return;
    }

    if (isAuthLive && hasAuthDone()) {
      const origin = consumePostAuthReturn();
      if (origin) {
        window.location.replace(origin);
        return;
      }
      navigateBack({ push: (href) => router.replace(href) }, buildFlowHref("/entrar", query));
      return;
    }

    router.replace(buildFlowHref("/entrar", query));
  }, [eventContext?.isExample, query, router]);

  const entryHref = buildFlowHref("/entrar", query);
  const recoverHref = buildFlowHref("/recuperar-pin", query);
  const displayContact =
    channel === "whatsapp" ? `+55 ${contact}` : contact;

  const submitPin = async (pinValue: string) => {
    if (submitting) return;
    setPinError(null);
    setFormError(null);

    if (pinValue.length < 4) {
      setPinError("Digite os 4 dígitos do seu PIN.");
      return;
    }

    setSubmitting(true);
    setPinBlocked(false);
    if (isAuthLive) {
      try {
        await authLogin(contact, pinValue);
        clearAuthDraft();
        markAuthDone(
          eventContext ? `/evento/${encodeURIComponent(eventContext.ref)}` : readLastEventPath(),
        );
        window.location.replace(
          safeRedirect ||
            (eventContext ? `/checkout?event=${encodeURIComponent(eventContext.ref)}` : "/perfil"),
        );
        return;
      } catch (err) {
        const code = err instanceof AuthApiError ? err.code : "";
        if (code === "device_not_recognized") {
          try {
            const { challengeId } = await authRequestDeviceCode(contact);
            writeAuthDraft({
              mode: "device",
              challengeId,
              code: undefined,
              codeError: undefined,
              codeSentAt: Date.now(),
            });
            router.push(buildFlowHref("/entrar/codigo", query));
            return;
          } catch (sendErr) {
            setFormError(
              sendErr instanceof Error
                ? sendErr.message
                : "Não foi possível enviar o código.",
            );
          }
        } else if (code === "pin_blocked") {
          setPinBlocked(true);
          setFormError((err as Error).message);
          setPinSlots(createEmptySlots(4));
        } else if (code === "wrong_pin" || code === "invalid_pin") {
          setPinError((err as Error).message);
          setPinSlots(createEmptySlots(4));
        } else {
          setFormError(
            err instanceof Error ? err.message : "Não foi possível entrar agora.",
          );
        }
        setErrorKey((k) => k + 1);
        setSubmitting(false);
        return;
      }
    }
    try {
      const result = await loginWithPin({
        channel,
        identifier: contact,
        pin: pinValue,
        eventRef: eventContext?.ref,
      });

      const resolvedTarget =
        safeRedirect || sanitizeRelativeRedirect(result.redirectTo) || "/perfil";

      clearAuthDraft();

      if (result.mode === "api") {
        window.location.assign(resolvedTarget);
        return;
      }

      setAuthResult({
        ...result,
        redirectTo: resolvedTarget,
      });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível entrar agora. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isSlotsComplete(pinSlots)) {
      setPinError("Digite os 4 dígitos do seu PIN.");
      return;
    }
    void submitPin(joinSlots(pinSlots));
  };

  if (!ready) return null;

  return (
    <AuthShell
      eventContext={eventContext}
      query={query}
      backHref={authResult ? undefined : entryHref}
    >
      {authResult ? (
        <AuthSuccessPanel
          result={authResult}
          eventContext={eventContext}
          query={query}
        />
      ) : (
        <>
          <h1 className={styles.heading}>Digite seu PIN</h1>
          <p className={styles.contactLine}>
            <span className={styles.contactValue}>{displayContact}</span>
            <span className={styles.contactSep} aria-hidden="true">
              ·
            </span>
            <Link href={entryHref} className={styles.inlineLink}>
              Trocar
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
              <label htmlFor="login-pin-0" className={styles.srOnly}>
                PIN de 4 dígitos
              </label>

              <CodeInput
                key={errorKey}
                idPrefix="login-pin"
                length={4}
                slots={pinSlots}
                onChange={(next) => {
                  setPinSlots(next);
                  if (pinError) setPinError(null);
                  if (formError) setFormError(null);
                }}
                onComplete={(code) => {
                  void submitPin(code);
                }}
                masked={!showPin}
                disabled={submitting || pinBlocked}
                hasError={Boolean(pinError)}
                describedBy={pinError ? "login-pin-error" : undefined}
                autoFocusFirst
                autoComplete="current-password"
                labelPrefix="PIN"
              />

              {pinError && (
                <p id="login-pin-error" className={styles.fieldError}>
                  {pinError}
                </p>
              )}
            </div>

            {pinBlocked ? (
              <Link href={recoverHref} className={styles.primaryBtn}>
                Criar novo PIN
              </Link>
            ) : (
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={submitting}
              >
                {submitting && <SpinnerIcon className={styles.spinner} />}
                <span>
                  {eventContext ? "Continuar para o pagamento" : "Entrar"}
                </span>
              </button>
            )}
          </form>

          <div className={styles.utilityRow}>
            <button
              type="button"
              className={styles.utilityBtn}
              onClick={() => setShowPin((prev) => !prev)}
              aria-label={
                showPin ? "Ocultar dígitos do PIN" : "Mostrar dígitos do PIN"
              }
            >
              {showPin ? (
                <EyeOffIcon width={14} height={14} />
              ) : (
                <EyeIcon width={14} height={14} />
              )}
              <span>{showPin ? "Ocultar PIN" : "Mostrar PIN"}</span>
            </button>
            <span className={styles.utilityDot} aria-hidden="true">
              ·
            </span>
            <Link href={recoverHref} className={styles.utilityBtn}>
              Esqueci meu PIN
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
}
