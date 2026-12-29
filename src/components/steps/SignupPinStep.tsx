"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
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
  consumePostAuthReturn,
  hasAuthDone,
  markAuthDone,
  readAuthDraft,
  readLastEventPath,
  sanitizeRelativeRedirect,
  writeAuthDraft,
  type FlowQueryParams,
} from "@/lib/auth-flow";
import { AuthApiError, authSignup, isAuthLive } from "@/lib/customer-auth";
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
  const [cpfTaken, setCpfTaken] = useState(false);
  const [authResult, setAuthResult] = useState<AuthSuccessResult | null>(null);
  const [errorKey, setErrorKey] = useState(0);

  useEffect(() => {
    const draft = readAuthDraft();
    if (isAuthLive && !(draft.challengeId && draft.code && draft.cpf && draft.fullName)) {
      if (hasAuthDone()) {
        const origin = consumePostAuthReturn();
        if (origin) {
          window.location.replace(origin);
          return;
        }
      }
      router.replace(
        buildFlowHref(
          !draft.contact ? "/entrar" : !draft.code ? "/cadastro/verificar" : "/cadastro/nome",
          query,
        ),
      );
      return;
    }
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
      setPinError("Escolha 4 dígitos para seu PIN.");
      return;
    }

    setSubmitting(true);
    setCpfTaken(false);
    if (isAuthLive) {
      const draft = readAuthDraft();
      try {
        const result = await authSignup({
          contact,
          challengeId: draft.challengeId ?? "",
          code: draft.code ?? "",
          pin: joinSlots(pinSlots),
          name: fullName,
          cpf: draft.cpf ?? "",
        });
        if (!result.session) {
          // Account created; the session could not open. Log in with the new PIN.
          writeAuthDraft({
            mode: undefined,
            challengeId: undefined,
            code: undefined,
            cpf: undefined,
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
        if (code === "wrong_signup_code" || code === "invalid_code") {
          writeAuthDraft({ code: undefined, codeError: (err as Error).message });
          router.push(buildFlowHref("/cadastro/verificar", query));
          return;
        }
        if (code === "signup_challenge_closed" || code === "invalid_challenge_id") {
          writeAuthDraft({
            code: undefined,
            codeError: (err as Error).message,
            codeSentAt: 0,
          });
          router.push(buildFlowHref("/cadastro/verificar", query));
          return;
        }
        if (code === "invalid_name") {
          writeAuthDraft({ nameError: (err as Error).message });
          router.push(buildFlowHref("/cadastro/nome", query));
          return;
        }
        if (code === "invalid_cpf") {
          writeAuthDraft({ cpfError: (err as Error).message });
          router.push(buildFlowHref("/cadastro/nome", query));
          return;
        }
        if (code === "invalid_pin") {
          setPinError((err as Error).message);
          setPinSlots(createEmptySlots(4));
          setErrorKey((k) => k + 1);
          setSubmitting(false);
          return;
        }
        if (code === "cpf_taken") {
          // Backend closes the signup challenge when CPF is already registered.
          writeAuthDraft({ code: undefined, codeSentAt: 0 });
          setCpfTaken(true);
          setFormError(
            "Este CPF já tem uma conta no Ingresso Livre. Entre na sua conta ou volte para tentar com outro CPF.",
          );
          setErrorKey((k) => k + 1);
          setSubmitting(false);
          return;
        }
        setFormError(err instanceof Error ? err.message : "Não foi possível criar sua conta agora.");
        setErrorKey((k) => k + 1);
        setSubmitting(false);
        return;
      }
    }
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
          <h1 className={styles.heading}>Crie seu PIN</h1>
          <p className={styles.subtitle}>
            4 dígitos para entrar nas próximas compras.
          </p>

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div key={errorKey} className={styles.alertError} role="alert">
                <AlertCircleIcon className={styles.alertIcon} />
                <span>{formError}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="signup-pin-0" className={styles.srOnly}>
                PIN de 4 dígitos
              </label>

              <CodeInput
                key={errorKey}
                idPrefix="signup-pin"
                length={4}
                slots={pinSlots}
                onChange={(next) => {
                  setPinSlots(next);
                  if (pinError) setPinError(null);
                  if (formError) setFormError(null);
                }}
                masked={!showPin}
                disabled={submitting || cpfTaken}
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

            {cpfTaken ? (
              <>
                <Link
                  href={buildFlowHref("/entrar", query)}
                  className={styles.primaryBtn}
                  onClick={() => clearAuthDraft()}
                >
                  Entrar na minha conta
                </Link>
                <Link
                  href={buildFlowHref("/cadastro/verificar", query)}
                  className={styles.secondaryBtn}
                  onClick={() =>
                    writeAuthDraft({
                      code: undefined,
                      codeSentAt: 0,
                      codeError:
                        "O código anterior foi encerrado. Peça um novo código para tentar com outro CPF.",
                    })
                  }
                >
                  Tentar com outro CPF
                </Link>
              </>
            ) : (
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={submitting}
              >
                {submitting && <SpinnerIcon className={styles.spinner} />}
                <span>
                  {eventContext ? "Finalizar e pagar" : "Finalizar cadastro"}
                </span>
              </button>
            )}

            <p className={styles.legalNote}>
              Ao criar a conta, você concorda com os{" "}
              <Link href="/termos" target="_blank">Termos de uso</Link> e a{" "}
              <Link href="/privacidade" target="_blank">Política de privacidade</Link>.
            </p>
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
