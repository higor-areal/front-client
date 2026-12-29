"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  resetPin,
  sendVerificationCode,
  verifyCode,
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
  authRequestPinResetCode,
  authResetPin,
  isAuthLive,
} from "@/lib/customer-auth";
import { formatBrPhone, isValidBrWhatsApp } from "@/lib/phone";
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

interface RecoverPinStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

type RecoveryStage = "contact" | "verify" | "new-pin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = isAuthLive ? 60 : 30;

export function RecoverPinStep({ eventContext, query }: RecoverPinStepProps) {
  const router = useRouter();
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const [stage, setStage] = useState<RecoveryStage>("contact");
  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  const [challengeId, setChallengeId] = useState<string | undefined>(undefined);
  const [verifiedCode, setVerifiedCode] = useState<string | undefined>(undefined);
  const [codeSlots, setCodeSlots] = useState<string[]>(() =>
    createEmptySlots(6),
  );
  const [pinSlots, setPinSlots] = useState<string[]>(() => createEmptySlots(4));
  const [verificationToken, setVerificationToken] = useState<
    string | undefined
  >(undefined);
  const [showPin, setShowPin] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorKey, setErrorKey] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);

  useEffect(() => {
    if (isAuthLive && hasAuthDone()) {
      const origin = consumePostAuthReturn();
      if (origin) {
        window.location.replace(origin);
        return;
      }
    }
    const draft = readAuthDraft();
    if (!draft.contact) return;

    if (isAuthLive) {
      setChannel("whatsapp");
      setWhatsapp(formatBrPhone(draft.contact));
      return;
    }

    setChannel(draft.channel);
    if (draft.channel === "whatsapp") {
      setWhatsapp(formatBrPhone(draft.contact));
    } else {
      setEmail(draft.contact);
    }

    setStage("verify");
    setCooldown(RESEND_SECONDS);
    void sendVerificationCode({
      channel: draft.channel,
      identifier: draft.contact,
      purpose: "recovery",
    }).catch(() => {
      // Errors surface on resend if initial trigger fails
    });
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const activeContact = channel === "whatsapp" ? whatsapp : email;
  const displayContact =
    channel === "whatsapp" ? `+55 ${whatsapp}` : email.trim();
  const entryHref = buildFlowHref("/entrar", query);

  const validateContact = (): string | null => {
    if (channel === "whatsapp") {
      if (!whatsapp.trim()) return "Informe seu WhatsApp com DDD.";
      if (!isValidBrWhatsApp(whatsapp)) {
        return "Número inválido. Ex.: (11) 98421-3309.";
      }
      return null;
    }

    if (!email.trim()) return "Informe seu e-mail.";
    if (!EMAIL_PATTERN.test(email.trim())) {
      return "Digite um e-mail válido.";
    }
    return null;
  };

  const handleSendCode = async (event: FormEvent) => {
    event.preventDefault();
    setFieldError(null);
    setFormError(null);

    const err = validateContact();
    if (err) {
      setFieldError(err);
      return;
    }

    setSubmitting(true);
    if (isAuthLive) {
      try {
        const res = await authRequestPinResetCode(whatsapp);
        setChallengeId(res.challengeId);
        setVerifiedCode(undefined);
        setCodeSlots(createEmptySlots(6));
        setStage("verify");
        setCooldown(RESEND_SECONDS);
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : "Não foi possível enviar o código agora. Tente novamente.",
        );
        setErrorKey((k) => k + 1);
      } finally {
        setSubmitting(false);
      }
      return;
    }
    try {
      await sendVerificationCode({
        channel,
        identifier: activeContact,
        purpose: "recovery",
      });
      setStage("verify");
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar o código agora. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitVerifyCode = async (codeValue: string) => {
    if (submitting) return;
    setFieldError(null);
    setFormError(null);

    if (codeValue.length < 6) {
      setFieldError("Digite os 6 dígitos enviados.");
      return;
    }

    if (isAuthLive) {
      // The API checks the reset code together with the new PIN in the last step.
      setVerifiedCode(codeValue);
      setPinSlots(createEmptySlots(4));
      setStage("new-pin");
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyCode({
        channel,
        identifier: activeContact,
        code: codeValue,
        purpose: "recovery",
      });
      setVerificationToken(result.verificationToken);
      setStage("new-pin");
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Código inválido ou expirado. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = (event: FormEvent) => {
    event.preventDefault();
    if (!isSlotsComplete(codeSlots)) {
      setFieldError("Digite os 6 dígitos enviados.");
      return;
    }
    void submitVerifyCode(joinSlots(codeSlots));
  };

  const handleSaveNewPin = async (event: FormEvent) => {
    event.preventDefault();
    setFieldError(null);
    setFormError(null);

    if (!isSlotsComplete(pinSlots)) {
      setFieldError("Escolha 4 dígitos para o novo PIN.");
      return;
    }

    setSubmitting(true);
    if (isAuthLive) {
      try {
        const result = await authResetPin({
          contact: whatsapp,
          challengeId: challengeId ?? "",
          code: verifiedCode ?? "",
          pin: joinSlots(pinSlots),
        });
        if (!result.session) {
          writeAuthDraft({
            channel: "whatsapp",
            contact: whatsapp.trim(),
            verified: true,
            mode: undefined,
            challengeId: undefined,
            code: undefined,
            codeError: undefined,
          });
          router.push(buildFlowHref("/entrar/pin", query));
          return;
        }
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
        if (code === "wrong_pin_reset_code" || code === "invalid_code") {
          setVerifiedCode(undefined);
          setCodeSlots(createEmptySlots(6));
          setFormError((err as Error).message);
          setErrorKey((k) => k + 1);
          setStage("verify");
        } else if (code === "pin_reset_challenge_closed" || code === "invalid_challenge_id") {
          setVerifiedCode(undefined);
          setCodeSlots(createEmptySlots(6));
          setCooldown(0);
          setFormError((err as Error).message);
          setErrorKey((k) => k + 1);
          setStage("verify");
        } else if (code === "invalid_phone") {
          setFormError((err as Error).message);
          setErrorKey((k) => k + 1);
          setStage("contact");
        } else if (code === "invalid_pin") {
          setFieldError((err as Error).message);
          setPinSlots(createEmptySlots(4));
          setErrorKey((k) => k + 1);
        } else {
          setFormError(
            err instanceof Error
              ? err.message
              : "Não foi possível atualizar seu PIN agora. Tente novamente.",
          );
          setErrorKey((k) => k + 1);
        }
        setSubmitting(false);
        return;
      }
    }
    try {
      const result = await resetPin({
        channel,
        identifier: activeContact,
        newPin: joinSlots(pinSlots),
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
          : "Não foi possível atualizar seu PIN agora. Tente novamente.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending || submitting) return;
    setResending(true);
    setFormError(null);
    if (isAuthLive) {
      try {
        const res = await authRequestPinResetCode(whatsapp);
        setChallengeId(res.challengeId);
        setVerifiedCode(undefined);
        setCodeSlots(createEmptySlots(6));
        setCooldown(RESEND_SECONDS);
      } catch (err) {
        setFormError(
          err instanceof Error
            ? err.message
            : "Falha ao reenviar. Tente novamente em instantes.",
        );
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
        identifier: activeContact,
        purpose: "recovery",
      });
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Falha ao reenviar. Tente novamente em instantes.",
      );
    } finally {
      setResending(false);
    }
  };

  const stepProgress =
    authResult || stage === "contact"
      ? undefined
      : { current: stage === "verify" ? 1 : 2, total: 2 };

  return (
    <AuthShell
      eventContext={eventContext}
      query={query}
      backHref={
        authResult || stage === "new-pin" || (isAuthLive && stage === "verify")
          ? undefined
          : entryHref
      }
      onBackClick={
        !authResult && stage === "new-pin"
          ? () => {
              setFieldError(null);
              setFormError(null);
              setStage("verify");
            }
          : !authResult && isAuthLive && stage === "verify"
            ? () => {
                setFieldError(null);
                setFormError(null);
                setStage("contact");
              }
            : undefined
      }
      stepProgress={stepProgress}
    >
      {authResult ? (
        <AuthSuccessPanel
          result={authResult}
          eventContext={eventContext}
          query={query}
          headline="Novo PIN salvo."
        />
      ) : stage === "contact" ? (
        <>
          <h1 className={styles.heading}>Recuperar PIN</h1>
          <p className={styles.subtitle}>
            {channel === "whatsapp"
              ? "Enviaremos um código de 6 dígitos no seu WhatsApp."
              : "Enviaremos um código de 6 dígitos no seu e-mail."}
          </p>

          <form className={styles.form} onSubmit={handleSendCode} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="recover-contact" className={styles.srOnly}>
                {channel === "whatsapp" ? "WhatsApp" : "E-mail"}
              </label>
              <div
                className={[
                  styles.inputShell,
                  fieldError ? styles.inputShellError : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {channel === "whatsapp" && (
                  <span className={styles.prefix}>+55</span>
                )}
                <input
                  id="recover-contact"
                  type={channel === "whatsapp" ? "tel" : "email"}
                  inputMode={channel === "whatsapp" ? "tel" : "email"}
                  autoComplete={
                    channel === "whatsapp" ? "tel-national" : "email"
                  }
                  autoFocus
                  className={styles.input}
                  placeholder={
                    channel === "whatsapp"
                      ? "(11) 98421-3309"
                      : "voce@exemplo.com"
                  }
                  value={activeContact}
                  disabled={submitting}
                  aria-invalid={Boolean(fieldError) || undefined}
                  aria-describedby={
                    fieldError ? "recover-contact-error" : undefined
                  }
                  onChange={(e) => {
                    if (channel === "whatsapp") {
                      setWhatsapp(formatBrPhone(e.target.value));
                    } else {
                      setEmail(e.target.value);
                    }
                    if (fieldError) setFieldError(null);
                  }}
                />
              </div>
              {fieldError && (
                <p id="recover-contact-error" className={styles.fieldError}>
                  {fieldError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={submitting}
            >
              {submitting && <SpinnerIcon className={styles.spinner} />}
              <span>Enviar código</span>
            </button>
          </form>

          {!isAuthLive && (
            <div className={styles.utilityRow}>
              <button
                type="button"
                className={styles.utilityBtn}
                disabled={submitting}
                onClick={() => {
                  setChannel((prev) =>
                    prev === "whatsapp" ? "email" : "whatsapp",
                  );
                  setFieldError(null);
                }}
              >
                {channel === "whatsapp"
                  ? "Prefere usar e-mail?"
                  : "Voltar para WhatsApp"}
              </button>
            </div>
          )}
        </>
      ) : stage === "verify" ? (
        <>
          <h1 className={styles.heading}>Confirme o código</h1>
          <p className={styles.contactLine}>
            Código enviado para{" "}
            <span className={styles.contactValue}>{displayContact}</span>
            <span className={styles.contactSep} aria-hidden="true">
              ·
            </span>
            <Link
              href={entryHref}
              className={styles.inlineLink}
              onClick={(e) => {
                if (isAuthLive) {
                  e.preventDefault();
                  setFieldError(null);
                  setFormError(null);
                  setStage("contact");
                }
              }}
            >
              Trocar
            </Link>
          </p>

          <form className={styles.form} onSubmit={handleVerifyCode} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="recover-code-0" className={styles.srOnly}>
                Código de 6 dígitos
              </label>

              <CodeInput
                key={errorKey}
                idPrefix="recover-code"
                length={6}
                slots={codeSlots}
                onChange={(next) => {
                  setCodeSlots(next);
                  if (fieldError) setFieldError(null);
                  if (formError) setFormError(null);
                }}
                onComplete={(code) => {
                  void submitVerifyCode(code);
                }}
                masked={false}
                disabled={submitting}
                hasError={Boolean(fieldError)}
                describedBy={fieldError ? "recover-code-error" : undefined}
                autoFocusFirst
                autoComplete="one-time-code"
                labelPrefix="Código de recuperação"
              />

              {fieldError && (
                <p id="recover-code-error" className={styles.fieldError}>
                  {fieldError}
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
        </>
      ) : (
        <>
          <h1 className={styles.heading}>Novo PIN</h1>
          <p className={styles.subtitle}>
            Escolha 4 novos dígitos para sua conta.
          </p>

          <form className={styles.form} onSubmit={handleSaveNewPin} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="recover-new-pin-0" className={styles.srOnly}>
                Novo PIN de 4 dígitos
              </label>

              <CodeInput
                key={errorKey}
                idPrefix="recover-new-pin"
                length={4}
                slots={pinSlots}
                onChange={(next) => {
                  setPinSlots(next);
                  if (fieldError) setFieldError(null);
                  if (formError) setFormError(null);
                }}
                masked={!showPin}
                disabled={submitting}
                hasError={Boolean(fieldError)}
                describedBy={fieldError ? "recover-pin-error" : undefined}
                autoFocusFirst
                autoComplete="new-password"
                labelPrefix="Novo PIN"
              />

              {fieldError && (
                <p id="recover-pin-error" className={styles.fieldError}>
                  {fieldError}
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
                {eventContext ? "Salvar e pagar" : "Salvar e entrar"}
              </span>
            </button>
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
          </div>
        </>
      )}
    </AuthShell>
  );
}
