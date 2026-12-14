"use client";

import { useEffect, useState, type FormEvent } from "react";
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
  readAuthDraft,
  sanitizeRelativeRedirect,
  type FlowQueryParams,
} from "@/lib/auth-flow";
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
import { AuthShell, AuthSuccessPanel, ContactChip } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface RecoverPinStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

type RecoveryStage = "contact" | "verify" | "new-pin";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RecoverPinStep({ eventContext, query }: RecoverPinStepProps) {
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const [stage, setStage] = useState<RecoveryStage>("contact");
  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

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
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);

  useEffect(() => {
    const draft = readAuthDraft();
    if (!draft.contact) return;

    setChannel(draft.channel);
    if (draft.channel === "whatsapp") {
      setWhatsapp(formatBrPhone(draft.contact));
    } else {
      setEmail(draft.contact);
    }

    setStage("verify");
    setCooldown(30);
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
      if (!whatsapp.trim()) return "Informe seu número de WhatsApp com DDD.";
      if (!isValidBrWhatsApp(whatsapp)) {
        return "Número inválido. Use DDD + número (ex.: (11) 98421-3309).";
      }
      return null;
    }

    if (!email.trim()) return "Informe seu endereço de e-mail.";
    if (!EMAIL_PATTERN.test(email.trim())) {
      return "Digite um e-mail válido (ex.: nome@dominio.com).";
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
    try {
      await sendVerificationCode({
        channel,
        identifier: activeContact,
        purpose: "recovery",
      });
      setStage("verify");
      setCooldown(30);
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

  const handleVerifyCode = async (event: FormEvent) => {
    event.preventDefault();
    setFieldError(null);
    setFormError(null);

    if (!isSlotsComplete(codeSlots)) {
      setFieldError("Digite os 6 dígitos do código enviado.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyCode({
        channel,
        identifier: activeContact,
        code: joinSlots(codeSlots),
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

  const handleSaveNewPin = async (event: FormEvent) => {
    event.preventDefault();
    setFieldError(null);
    setFormError(null);

    if (!isSlotsComplete(pinSlots)) {
      setFieldError("Escolha um novo PIN numérico de 4 dígitos.");
      return;
    }

    setSubmitting(true);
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
    try {
      await sendVerificationCode({
        channel,
        identifier: activeContact,
        purpose: "recovery",
      });
      setCooldown(30);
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
      backHref={authResult || stage === "new-pin" ? undefined : entryHref}
      onBackClick={
        !authResult && stage === "new-pin"
          ? () => {
              setFieldError(null);
              setFormError(null);
              setStage("verify");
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
          <h1 className={styles.heading}>Recuperar meu PIN</h1>
          <p className={styles.subtitle}>
            Informe seu WhatsApp ou e-mail cadastrado para receber um código de
            6 dígitos.
          </p>

          <div
            className={styles.segmented}
            role="group"
            aria-label="Canal de recuperação"
          >
            <span
              className={[
                styles.segmentSlider,
                channel === "email" ? styles.segmentSliderRight : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden="true"
            />
            <button
              type="button"
              aria-pressed={channel === "whatsapp"}
              className={[
                styles.segmentBtn,
                channel === "whatsapp" ? styles.segmentBtnActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => {
                setChannel("whatsapp");
                setFieldError(null);
              }}
            >
              WhatsApp
            </button>
            <button
              type="button"
              aria-pressed={channel === "email"}
              className={[
                styles.segmentBtn,
                channel === "email" ? styles.segmentBtnActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => {
                setChannel("email");
                setFieldError(null);
              }}
            >
              E-mail
            </button>
          </div>

          <form className={styles.form} onSubmit={handleSendCode} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="recover-contact" className={styles.label}>
                  {channel === "whatsapp" ? "WhatsApp" : "E-mail"}
                </label>
              </div>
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
        </>
      ) : stage === "verify" ? (
        <>
          <h1 className={styles.heading}>Confirme o código</h1>
          <p className={styles.subtitle}>
            Digite os 6 dígitos enviados para redefinir o seu PIN de acesso.
          </p>

          <ContactChip
            displayValue={displayContact}
            editHref={entryHref}
            actionLabel="Trocar"
          />

          <form className={styles.form} onSubmit={handleVerifyCode} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="recover-code-0" className={styles.label}>
                  Código de 6 dígitos
                </label>
              </div>

              <CodeInput
                idPrefix="recover-code"
                length={6}
                slots={codeSlots}
                onChange={(next) => {
                  setCodeSlots(next);
                  if (fieldError) setFieldError(null);
                  if (formError) setFormError(null);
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
        </>
      ) : (
        <>
          <h1 className={styles.heading}>Defina um novo PIN</h1>
          <p className={styles.subtitle}>
            Escolha 4 novos dígitos para entrar na sua conta.
          </p>

          <form className={styles.form} onSubmit={handleSaveNewPin} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="recover-new-pin-0" className={styles.label}>
                  Novo PIN de 4 dígitos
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
                {eventContext
                  ? "Salvar PIN e ir ao pagamento"
                  : "Salvar PIN e entrar"}
              </span>
            </button>
          </form>
        </>
      )}
    </AuthShell>
  );
}
