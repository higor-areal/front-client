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
  consumePostAuthReturn,
  hasAuthDone,
  readAuthDraft,
  sanitizeRelativeRedirect,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { formatBrPhone, isValidBrWhatsApp } from "@/lib/phone";
import { navigateBack } from "@/lib/navigation";
import {
  authMe,
  authRequestDeviceCode,
  authRequestSignupCode,
  getCachedSessionStatus,
  isAuthLive,
  isKnownDevicePhone,
} from "@/lib/customer-auth";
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
  const [choosing, setChoosing] = useState(false);
  const [choiceBusy, setChoiceBusy] = useState<"login" | "signup" | null>(null);
  const [hidingForRedirect, setHidingForRedirect] = useState(false);
  const [errorKey, setErrorKey] = useState(0);

  const showError = (message: string) => {
    setFormError(message);
    setErrorKey((k) => k + 1);
  };

  /* Already logged in: skip the form and go straight to the destination.
     If the customer just finished auth and swiped back onto /entrar, hide the
     form immediately and jump straight back to the saved event/origin. */
  useEffect(() => {
    if (!isAuthLive) return;
    if (hasAuthDone()) {
      setHidingForRedirect(true);
      const origin = consumePostAuthReturn();
      if (origin) {
        window.location.replace(origin);
        return;
      }
      navigateBack(
        { push: (href) => window.location.replace(href) },
        safeRedirect || "/perfil",
      );
      return;
    }
    const GUARD_KEY = "il_auto_skip_at";
    if (getCachedSessionStatus() === "unauthenticated") return;
    try {
      const last = Number(window.sessionStorage.getItem(GUARD_KEY) ?? 0);
      if (Date.now() - last < 15_000) return;
    } catch {
      // Storage unavailable: still try once.
    }
    let alive = true;
    authMe()
      .then(() => {
        if (!alive) return;
        try {
          window.sessionStorage.setItem(GUARD_KEY, String(Date.now()));
        } catch {
          // ignore
        }
        window.location.replace(safeRedirect || "/perfil");
      })
      .catch(() => {
        // No session: show the form.
      });
    return () => {
      alive = false;
    };
  }, [safeRedirect]);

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

  const toggleChannel = () => {
    setChannel((prev) => (prev === "whatsapp" ? "email" : "whatsapp"));
    setContactError(null);
    setFormError(null);
  };

  const validateContact = (): string | null => {
    if (channel === "whatsapp") {
      if (!whatsapp.trim()) {
        return "Informe seu WhatsApp com DDD.";
      }
      if (!isValidBrWhatsApp(whatsapp)) {
        return "Número inválido. Ex.: (11) 98421-3309.";
      }
      return null;
    }

    if (!email.trim()) {
      return "Informe seu e-mail.";
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      return "Digite um e-mail válido.";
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
    if (isAuthLive) {
      writeAuthDraft({
        channel: "whatsapp",
        contact: whatsapp.trim(),
        verified: false,
        mode: undefined,
        challengeId: undefined,
        code: undefined,
        codeError: undefined,
        nameError: undefined,
        cpfError: undefined,
      });
      if (isKnownDevicePhone(whatsapp)) {
        router.push(buildFlowHref("/entrar/pin", query));
        return;
      }
      setChoosing(true);
      setSubmitting(false);
      return;
    }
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

  const handleChoose = async (intent: "login" | "signup") => {
    if (choiceBusy) return;
    setFormError(null);
    setChoiceBusy(intent);
    try {
      const { challengeId } =
        intent === "login"
          ? await authRequestDeviceCode(whatsapp)
          : await authRequestSignupCode(whatsapp);
      writeAuthDraft({
        channel: "whatsapp",
        contact: whatsapp.trim(),
        verified: false,
        mode: intent === "login" ? "device" : "signup",
        challengeId,
        code: undefined,
        codeError: undefined,
        nameError: undefined,
        cpfError: undefined,
        codeSentAt: Date.now(),
      });
      router.push(
        buildFlowHref(intent === "login" ? "/entrar/codigo" : "/cadastro/verificar", query),
      );
    } catch (err) {
      showError(err instanceof Error ? err.message : "Não foi possível enviar o código.");
      setChoiceBusy(null);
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

  if (hidingForRedirect) return null;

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
          <h1 className={styles.heading}>Ingresso Livre</h1>
          <p className={styles.subtitle}>
            {channel === "whatsapp"
              ? "Digite seu WhatsApp para continuar."
              : "Digite seu e-mail para continuar."}
          </p>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div key={errorKey} className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="entry-contact" className={styles.srOnly}>
                {channel === "whatsapp" ? "WhatsApp" : "E-mail"}
              </label>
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
                    if (choosing) setChoosing(false);
                  }}
                />
              </div>
              {contactError && (
                <p id="entry-contact-error" className={styles.fieldError}>
                  {contactError}
                </p>
              )}
            </div>

            {choosing ? (
              <div className={styles.choice}>
                <p className={styles.choiceText}>Você já tem conta no Ingresso Livre?</p>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  aria-busy={choiceBusy === "login"}
                  onClick={() => void handleChoose("login")}
                >
                  {choiceBusy === "login" && <SpinnerIcon className={styles.spinner} />}
                  <span>Já tenho conta</span>
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  aria-busy={choiceBusy === "signup"}
                  onClick={() => void handleChoose("signup")}
                >
                  {choiceBusy === "signup" && <SpinnerIcon className={styles.spinner} />}
                  <span>Criar conta</span>
                </button>
              </div>
            ) : (
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={submitting || googleLoading}
              >
                {submitting && <SpinnerIcon className={styles.spinner} />}
                <span>Continuar</span>
              </button>
            )}
          </form>

          {!isAuthLive && (
          <>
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

          <div className={styles.utilityRow}>
            <button
              type="button"
              className={styles.utilityBtn}
              disabled={submitting || googleLoading}
              onClick={toggleChannel}
            >
              {channel === "whatsapp"
                ? "Prefere usar e-mail?"
                : "Voltar para WhatsApp"}
            </button>
          </div>
          </>
          )}
        </>
      )}
    </AuthShell>
  );
}
