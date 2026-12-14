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
  readAuthDraft,
  sanitizeRelativeRedirect,
  type FlowQueryParams,
} from "@/lib/auth-flow";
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
import { AuthShell, AuthSuccessPanel, ContactChip } from "../AuthShell";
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
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);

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

    router.replace(buildFlowHref("/entrar", query));
  }, [eventContext?.isExample, query, router]);

  const entryHref = buildFlowHref("/entrar", query);
  const recoverHref = buildFlowHref("/recuperar-pin", query);
  const displayContact =
    channel === "whatsapp" ? `+55 ${contact}` : contact;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setPinError(null);
    setFormError(null);

    if (!isSlotsComplete(pinSlots)) {
      setPinError("Digite os 4 dígitos do seu PIN.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithPin({
        channel,
        identifier: contact,
        pin: joinSlots(pinSlots),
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
          <p className={styles.subtitle}>
            {eventContext
              ? "Informe seu PIN de 4 dígitos para seguir ao pagamento."
              : "Informe seu PIN de 4 dígitos para acessar sua conta."}
          </p>

          <ContactChip displayValue={displayContact} editHref={entryHref} />

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="login-pin-0" className={styles.label}>
                  PIN de 4 dígitos
                </label>
                <div className={styles.labelActions}>
                  <button
                    type="button"
                    className={`${styles.textBtn} ${styles.textBtnMuted}`}
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={
                      showPin
                        ? "Ocultar dígitos do PIN"
                        : "Mostrar dígitos do PIN"
                    }
                  >
                    {showPin ? (
                      <EyeOffIcon width={14} height={14} />
                    ) : (
                      <EyeIcon width={14} height={14} />
                    )}
                    <span>{showPin ? "Ocultar" : "Mostrar"}</span>
                  </button>
                  <Link href={recoverHref} className={styles.textBtn}>
                    Esqueci meu PIN
                  </Link>
                </div>
              </div>

              <CodeInput
                idPrefix="login-pin"
                length={4}
                slots={pinSlots}
                onChange={(next) => {
                  setPinSlots(next);
                  if (pinError) setPinError(null);
                  if (formError) setFormError(null);
                }}
                masked={!showPin}
                disabled={submitting}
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
          </form>
        </>
      )}
    </AuthShell>
  );
}
