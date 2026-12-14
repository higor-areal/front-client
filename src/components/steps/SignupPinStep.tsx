"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  signupQuick,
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
import { AuthShell, AuthSuccessPanel } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface SignupPinStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

export function SignupPinStep({ eventContext, query }: SignupPinStepProps) {
  const router = useRouter();
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const [ready, setReady] = useState(false);
  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [contact, setContact] = useState("");
  const [fullName, setFullName] = useState("");
  const [verificationToken, setVerificationToken] = useState<
    string | undefined
  >(undefined);

  const [pinSlots, setPinSlots] = useState<string[]>(() => createEmptySlots(4));
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (draft.contact && draft.verified && draft.fullName) {
      setChannel(draft.channel);
      setContact(draft.contact);
      setFullName(draft.fullName);
      setVerificationToken(draft.verificationToken);
      setReady(true);
      return;
    }

    if (eventContext?.isExample) {
      setChannel(draft.channel || "whatsapp");
      setContact(draft.contact || "(11) 98421-3300");
      setFullName(draft.fullName || "Cliente Exemplo");
      setVerificationToken(draft.verificationToken);
      setReady(true);
      return;
    }

    const fallback = !draft.contact
      ? "/entrar"
      : !draft.verified
        ? "/cadastro/verificar"
        : "/cadastro/nome";
    router.replace(buildFlowHref(fallback, query));
  }, [eventContext?.isExample, query, router]);

  const backHref = buildFlowHref("/cadastro/nome", query);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setPinError(null);
    setFormError(null);

    if (!isSlotsComplete(pinSlots)) {
      setPinError("Crie um PIN numérico de 4 dígitos.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await signupQuick({
        name: fullName,
        channel,
        identifier: contact,
        pin: joinSlots(pinSlots),
        verificationToken,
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
          : "Não foi possível concluir seu cadastro agora. Tente novamente.",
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
      backHref={authResult ? undefined : backHref}
      stepProgress={authResult ? undefined : { current: 3, total: 3 }}
    >
      {authResult ? (
        <AuthSuccessPanel
          result={authResult}
          eventContext={eventContext}
          query={query}
          headline="Conta criada com sucesso."
        />
      ) : (
        <>
          <h1 className={styles.heading}>Crie seu PIN de acesso</h1>
          <p className={styles.subtitle}>
            Escolha 4 dígitos para entrar rapidamente nas suas próximas compras.
          </p>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="signup-pin-0" className={styles.label}>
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
                </div>
              </div>

              <CodeInput
                idPrefix="signup-pin"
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
                describedBy={pinError ? "signup-pin-error" : undefined}
                autoFocusFirst
                autoComplete="new-password"
                labelPrefix="Novo PIN"
              />

              {pinError && (
                <p id="signup-pin-error" className={styles.fieldError}>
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
                {eventContext
                  ? "Finalizar e ir ao pagamento"
                  : "Finalizar cadastro"}
              </span>
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
