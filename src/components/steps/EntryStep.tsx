"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  buildGoogleAuthUrl,
  checkContact,
  type AuthChannel,
  type AuthSuccessResult,
  type EventContextSummary,
} from "@/lib/auth-api";
import {
  buildFlowHref,
  readAuthDraft,
  sanitizeRelativeRedirect,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { formatBrPhone, isValidBrWhatsApp } from "@/lib/phone";
import { AlertCircleIcon, GoogleLogoIcon, SpinnerIcon } from "../Icons";
import { AuthShell, AuthSuccessPanel } from "../AuthShell";
import styles from "../AuthShell.module.css";

interface EntryStepProps {
  eventContext: EventContextSummary | null;
  query: FlowQueryParams;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EntryStep({ eventContext, query }: EntryStepProps) {
  const router = useRouter();
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);

  const [channel, setChannel] = useState<AuthChannel>("whatsapp");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [googleResult, setGoogleResult] = useState<AuthSuccessResult | null>(
    null,
  );

  useEffect(() => {
    const draft = readAuthDraft();
    if (!draft.contact) return;
    setChannel(draft.channel);
    if (draft.channel === "whatsapp") {
      setWhatsapp(formatBrPhone(draft.contact));
    } else {
      setEmail(draft.contact);
    }
  }, []);

  const activeContact = channel === "whatsapp" ? whatsapp : email;

  const switchChannel = (nextChannel: AuthChannel) => {
    if (nextChannel === channel) return;
    setChannel(nextChannel);
    setContactError(null);
    setFormError(null);
  };

  const validateContact = (): string | null => {
    if (channel === "whatsapp") {
      if (!whatsapp.trim()) {
        return "Informe seu número de WhatsApp com DDD.";
      }
      if (!isValidBrWhatsApp(whatsapp)) {
        return "Número inválido. Use DDD + número (ex.: (11) 98421-3309).";
      }
      return null;
    }

    if (!email.trim()) {
      return "Informe seu endereço de e-mail.";
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      return "Digite um e-mail válido (ex.: nome@dominio.com).";
    }
    return null;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setContactError(null);
    setFormError(null);

    const err = validateContact();
    if (err) {
      setContactError(err);
      return;
    }

    setSubmitting(true);
    try {
      const result = await checkContact({
        channel,
        identifier: activeContact,
      });

      writeAuthDraft({
        channel,
        contact: activeContact.trim(),
        verified: false,
        verificationToken: undefined,
      });

      const targetPath = result.exists ? "/entrar/pin" : "/cadastro/verificar";
      router.push(buildFlowHref(targetPath, query));
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Não foi possível continuar agora. Tente novamente.",
      );
      setSubmitting(false);
    }
  };

  const handleGoogleAuth = async () => {
    setContactError(null);
    setFormError(null);
    setGoogleLoading(true);

    const oauthUrl = buildGoogleAuthUrl(eventContext?.ref, safeRedirect);
    if (oauthUrl) {
      window.location.assign(oauthUrl);
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 380));
    setGoogleLoading(false);
    setGoogleResult({
      mode: "preview",
      customerName: "Conta Google",
      identifier: "Login via Google",
      redirectTo:
        safeRedirect ||
        (eventContext
          ? `/checkout?event=${encodeURIComponent(eventContext.ref)}`
          : "/perfil"),
    });
  };

  return (
    <AuthShell eventContext={eventContext} query={query}>
      {googleResult ? (
        <AuthSuccessPanel
          result={googleResult}
          eventContext={eventContext}
          query={query}
        />
      ) : (
        <>
          <h1 className={styles.heading}>Entre ou crie sua conta</h1>
          <p className={styles.subtitle}>
            {eventContext
              ? channel === "whatsapp"
                ? "Informe seu WhatsApp para continuar para o pagamento."
                : "Informe seu e-mail para continuar para o pagamento."
              : channel === "whatsapp"
                ? "Informe seu WhatsApp para acessar seus ingressos e perfil."
                : "Informe seu e-mail para acessar seus ingressos e perfil."}
          </p>

          <div
            className={styles.segmented}
            role="group"
            aria-label="Método de identificação"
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
              onClick={() => switchChannel("whatsapp")}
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
              onClick={() => switchChannel("email")}
            >
              E-mail
            </button>
          </div>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <div className={styles.labelRow}>
                <label htmlFor="entry-contact" className={styles.label}>
                  {channel === "whatsapp" ? "WhatsApp" : "E-mail"}
                </label>
              </div>
              <div
                className={[
                  styles.inputShell,
                  contactError ? styles.inputShellError : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {channel === "whatsapp" && (
                  <span className={styles.prefix}>+55</span>
                )}
                <input
                  id="entry-contact"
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
                  disabled={submitting || googleLoading}
                  aria-invalid={Boolean(contactError) || undefined}
                  aria-describedby={
                    contactError ? "entry-contact-error" : undefined
                  }
                  onChange={(e) => {
                    if (channel === "whatsapp") {
                      setWhatsapp(formatBrPhone(e.target.value));
                    } else {
                      setEmail(e.target.value);
                    }
                    if (contactError) setContactError(null);
                  }}
                />
              </div>
              {contactError && (
                <p id="entry-contact-error" className={styles.fieldError}>
                  {contactError}
                </p>
              )}
            </div>

            <button
              type="submit"
              className={styles.primaryBtn}
              disabled={submitting || googleLoading}
            >
              {submitting && <SpinnerIcon className={styles.spinner} />}
              <span>Continuar</span>
            </button>
          </form>

          <div className={styles.divider}>ou</div>

          <button
            type="button"
            className={styles.googleBtn}
            disabled={submitting || googleLoading}
            onClick={handleGoogleAuth}
          >
            {googleLoading ? (
              <SpinnerIcon className={styles.spinner} />
            ) : (
              <GoogleLogoIcon />
            )}
            <span>Continuar com Google</span>
          </button>
        </>
      )}
    </AuthShell>
  );
}
