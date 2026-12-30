/**
 * Direct browser client for the production customer auth API.
 * Uses httpOnly cookies (customer_device, customer_session) managed by the API
 * with credentials: "include" and browser-enforced Origin headers.
 *
 * Active when NEXT_PUBLIC_API_BASE_URL is set and NEXT_PUBLIC_API_FEATURES
 * includes "auth" (enabled by default).
 */
import { apiBaseFor } from "@/lib/api-config";
import { clearSignupGreeting, readSignupGreeting, saveSignupGreeting } from "@/lib/auth-flow";
import { toE164Br } from "@/lib/phone";

const API_BASE_URL = apiBaseFor("auth");

export const isAuthLive = Boolean(API_BASE_URL);

export type SessionStatus = "unknown" | "authenticated" | "unauthenticated";

const KNOWN_DEVICE_KEY = "il_device_hint_v1";
const SESSION_CACHE_TTL_MS = 60_000;

let cachedSessionStatus: SessionStatus = "unknown";
let cachedSessionAt = 0;
let firstName: string | undefined;

export function getSessionFirstName(): string | undefined {
  return cachedSessionStatus === "authenticated" ? firstName : undefined;
}

let sessionProbeInFlight: Promise<boolean> | null = null;
const sessionListeners = new Set<(status: SessionStatus) => void>();

function updateSessionCache(status: SessionStatus): void {
  if (status === "unauthenticated") {
    firstName = undefined;
    clearSignupGreeting();
  }
  cachedSessionStatus = status;
  cachedSessionAt = status === "unknown" ? 0 : Date.now();
  for (const listener of sessionListeners) {
    listener(status);
  }
}

export function getCachedSessionStatus(): SessionStatus {
  if (!isAuthLive) return "unknown";
  if (cachedSessionStatus !== "unknown" && Date.now() - cachedSessionAt < SESSION_CACHE_TTL_MS) {
    return cachedSessionStatus;
  }
  return "unknown";
}

export function subscribeSessionStatus(
  listener: (status: SessionStatus) => void,
): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

/**
 * Checks whether the customer has an active session in the background.
 * Deduplicates concurrent probes and caches the result briefly so buttons
 * can route immediately without bouncing through the wrong page.
 */
export async function preloadSession(force = false): Promise<boolean> {
  if (!isAuthLive) return false;
  if (!force) {
    const cached = getCachedSessionStatus();
    if (cached === "authenticated") return true;
    if (cached === "unauthenticated") return false;
  }
  if (sessionProbeInFlight) return sessionProbeInFlight;

  const probe = authMe()
    .then(() => true)
    .catch((err: unknown) => {
      if (err instanceof AuthApiError && err.status === 401) {
        return false;
      }
      // Transient network/503 failure: keep status unknown so next click can retry.
      updateSessionCache("unknown");
      return false;
    })
    .finally(() => {
      if (sessionProbeInFlight === probe) {
        sessionProbeInFlight = null;
      }
    });

  sessionProbeInFlight = probe;
  return probe;
}

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

const ERROR_MESSAGES: Record<string, string> = {
  invalid_request: "Confira os dados digitados e tente de novo.",
  payload_too_large: "Os dados enviados são muito grandes. Tente de novo.",
  origin_not_allowed:
    "Este endereço não tem permissão para acessar o login. Abra o site oficial do Ingresso Livre.",
  invalid_phone: "Número de WhatsApp inválido. Confira com DDD.",
  invalid_challenge_id: "Este código não é mais válido. Peça um novo código.",
  invalid_code: "Digite os 6 dígitos do código enviado no WhatsApp.",
  invalid_name: "Confira seu nome completo (sem símbolos especiais).",
  invalid_cpf: "CPF inválido. Confira os números digitados.",
  invalid_pin: "O PIN precisa ter 4 dígitos numéricos.",
  wrong_signup_code:
    "Código incorreto. Confira os 6 dígitos — na terceira tentativa o código é encerrado.",
  signup_challenge_closed: "Este código expirou ou foi encerrado. Peça um novo código.",
  cpf_taken: "Este CPF já tem uma conta no Ingresso Livre.",
  wrong_device_code:
    "Código incorreto. Confira os 6 dígitos — na terceira tentativa o código é encerrado.",
  device_challenge_closed: "Este código expirou ou foi encerrado. Peça um novo código.",
  wrong_pin:
    "PIN incorreto. Confira os 4 dígitos — 3 erros seguidos bloqueiam o PIN.",
  device_not_recognized:
    "Precisamos confirmar este aparelho com um código no WhatsApp.",
  pin_blocked:
    "Seu PIN foi bloqueado após 3 tentativas incorretas. Crie um novo PIN para continuar.",
  wrong_pin_reset_code:
    "Código incorreto. Confira os 6 dígitos — na terceira tentativa o código é encerrado.",
  pin_reset_challenge_closed:
    "Este código expirou ou foi encerrado. Confira o telefone ou peça um novo código.",
  invalid_session: "Sua sessão expirou. Entre de novo para continuar.",
  too_many_attempts: "Muitas tentativas seguidas. Aguarde um momento e tente de novo.",
  signup_challenge_unavailable:
    "Não foi possível enviar o código agora. Tente de novo em instantes.",
  signup_unavailable:
    "O cadastro está indisponível agora. Tente de novo com os mesmos dados.",
  signup_failed: "Não foi possível concluir o cadastro agora. Tente de novo.",
  device_challenge_unavailable:
    "Não foi possível enviar o código agora. Tente de novo em instantes.",
  device_unavailable:
    "Não foi possível confirmar o aparelho agora. Tente de novo em instantes.",
  device_failed: "Não foi possível confirmar o aparelho agora. Tente de novo.",
  login_unavailable:
    "O login está indisponível agora. Tente de novo em instantes.",
  login_failed: "Não foi possível entrar agora. Tente de novo.",
  session_unavailable:
    "Não foi possível verificar sua sessão agora. Tente de novo em instantes.",
  invalid_ticket_id: "Confira o link ou escolha um ingresso na sua conta.",
  ticket_not_found: "Não encontramos este ingresso na sua conta.",
  tickets_failed: "Não foi possível consultar seus ingressos. Tente de novo.",
  tickets_unavailable: "Seus ingressos estão indisponíveis no momento. Tente de novo.",
  ticket_qr_unavailable: "O QR Code está indisponível no momento.",
  ticket_qr_not_found: "Este ingresso está sem QR Code.",
  invalid_cursor: "A lista mudou. Carregue seus ingressos de novo.",
  guest_notices_unavailable: "Não foi possível consultar seus convites agora.",
  guest_notice_not_found: "Este convite já não está disponível.",
  pin_reset_challenge_unavailable:
    "Não foi possível enviar o código agora. Tente de novo em instantes.",
  pin_reset_unavailable:
    "Não foi possível trocar o PIN agora. Tente de novo com os mesmos dados.",
  pin_reset_failed: "Não foi possível trocar o PIN agora. Tente de novo.",
  disabled: "O login está desligado no servidor no momento.",
  unavailable: "O login está indisponível agora. Tente de novo em instantes.",
};

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const secs = Number(header.trim());
  if (Number.isFinite(secs) && secs > 0) return Math.ceil(secs);
  const dateMs = Date.parse(header);
  if (!Number.isNaN(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    return diff > 0 ? diff : undefined;
  }
  return undefined;
}

function formatRetryMessage(retryAfter?: number): string {
  if (!retryAfter) return ERROR_MESSAGES.too_many_attempts;
  if (retryAfter < 60) {
    return `Muitas tentativas seguidas. Aguarde ${retryAfter}s e tente de novo.`;
  }
  const mins = Math.ceil(retryAfter / 60);
  return `Muitas tentativas seguidas. Aguarde cerca de ${mins} min e tente de novo.`;
}

function messageFor(code: string, status: number, retryAfter?: number): string {
  if (code === "too_many_attempts" || status === 429) {
    return formatRetryMessage(retryAfter);
  }
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  if (status === 404) return ERROR_MESSAGES.disabled;
  return ERROR_MESSAGES.unavailable;
}

export async function callApi<T>(
  path: string,
  init: {
    method?: "GET" | "POST" | "PUT" | "DELETE";
    body?: Record<string, unknown>;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  if (!API_BASE_URL) {
    throw new AuthApiError(ERROR_MESSAGES.disabled, "disabled", 503);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
      credentials: "include",
      cache: "no-store",
      signal: init.signal,
    });
  } catch {
    throw new AuthApiError(
      "Sem conexão. Confira sua internet e tente de novo.",
      "network",
      0,
    );
  }

  const data =
    res.status === 204
      ? null
      : ((await res.json().catch(() => null)) as
          | ({ code?: string; message?: string } & Record<string, unknown>)
          | null);

  if (!res.ok) {
    const code =
      typeof data?.code === "string" && data.code
        ? data.code
        : res.status === 404
          ? "disabled"
          : res.status === 429
            ? "too_many_attempts"
            : "unavailable";
    const retryAfter = parseRetryAfter(res.headers.get("retry-after"));
    if (code === "invalid_session" && path !== "/customers/sessions/current") {
      updateSessionCache("unauthenticated");
    }
    const requestId = res.headers.get("x-request-id");
    if (requestId && res.status >= 500) {
      console.error("Falha na API do cliente", res.status, code, requestId);
    }
    throw new AuthApiError(messageFor(code, res.status, retryAfter), code, res.status, retryAfter);
  }

  return (data ?? undefined) as T;
}

/* ---------- Privacy-safe local hint for known-device fast path ---------- */

function phoneFingerprint(contact: string): string {
  const normalized = toE164Br(contact);
  // Two 32-bit FNV-1a passes so no raw phone number is ever persisted in localStorage.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalized.length; i++) {
    const c = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ (c + i), 2246822519);
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
}

export function isKnownDevicePhone(contact: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const stored = window.localStorage.getItem(KNOWN_DEVICE_KEY);
    return Boolean(stored) && stored === phoneFingerprint(contact);
  } catch {
    return false;
  }
}

export function markKnownDevicePhone(contact: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KNOWN_DEVICE_KEY, phoneFingerprint(contact));
  } catch {
    // Ignore storage restrictions
  }
}

export function clearKnownDevicePhone(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KNOWN_DEVICE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

/* ---------- Endpoints ---------- */

const phoneOf = (contact: string) => toE164Br(contact);

export async function authRequestSignupCode(contact: string): Promise<{ challengeId: string }> {
  const data = await callApi<{ challenge_id?: string }>("/customers/signup-challenges", {
    method: "POST",
    body: { phone: phoneOf(contact) },
  });
  if (typeof data?.challenge_id !== "string" || !data.challenge_id) {
    throw new AuthApiError(ERROR_MESSAGES.signup_challenge_unavailable, "unavailable", 503);
  }
  return { challengeId: data.challenge_id };
}

export async function authRequestDeviceCode(contact: string): Promise<{ challengeId: string }> {
  const data = await callApi<{ challenge_id?: string }>("/customers/device-challenges", {
    method: "POST",
    body: { phone: phoneOf(contact) },
  });
  if (typeof data?.challenge_id !== "string" || !data.challenge_id) {
    throw new AuthApiError(ERROR_MESSAGES.device_challenge_unavailable, "unavailable", 503);
  }
  return { challengeId: data.challenge_id };
}

export async function authRequestPinResetCode(contact: string): Promise<{ challengeId: string }> {
  const data = await callApi<{ challenge_id?: string }>("/customers/pin-reset-challenges", {
    method: "POST",
    body: { phone: phoneOf(contact) },
  });
  if (typeof data?.challenge_id !== "string" || !data.challenge_id) {
    throw new AuthApiError(ERROR_MESSAGES.pin_reset_challenge_unavailable, "unavailable", 503);
  }
  return { challengeId: data.challenge_id };
}

export async function authVerifyDevice(
  contact: string,
  challengeId: string,
  code: string,
): Promise<void> {
  await callApi<void>("/customers/devices", {
    method: "POST",
    body: { challenge_id: challengeId, code },
  });
  markKnownDevicePhone(contact);
}

export async function authLogin(contact: string, pin: string): Promise<void> {
  try {
    await callApi<void>("/customers/sessions", {
      method: "POST",
      body: { phone: phoneOf(contact), pin },
    });
    markKnownDevicePhone(contact);
    firstName = undefined;
    updateSessionCache("authenticated");
  } catch (err) {
    if (err instanceof AuthApiError && err.code === "device_not_recognized") {
      clearKnownDevicePhone();
    }
    throw err;
  }
}

export async function authSignup(p: {
  contact: string;
  challengeId: string;
  code: string;
  pin: string;
  name: string;
  cpf: string;
}): Promise<{ customerId: string; session: boolean }> {
  const data = await callApi<{ customer_id?: string }>("/customers", {
    method: "POST",
    body: {
      challenge_id: p.challengeId,
      code: p.code,
      name: p.name.trim(),
      cpf: p.cpf.replace(/\D/g, ""),
      pin: p.pin,
    },
  });
  markKnownDevicePhone(p.contact);

  // Signup sets customer_device; open customer_session immediately.
  let session = false;
  try {
    await authLogin(p.contact, p.pin);
    session = true;
  } catch {
    session = false;
  }

  const customerId = typeof data?.customer_id === "string" ? data.customer_id : "";
  if (session && customerId) {
    saveSignupGreeting(customerId, p.name);
    firstName = readSignupGreeting(customerId);
  }
  return { customerId, session };
}

export async function authResetPin(p: {
  contact: string;
  challengeId: string;
  code: string;
  pin: string;
}): Promise<{ session: boolean }> {
  await callApi<void>("/customers/pin-resets", {
    method: "POST",
    body: {
      phone: phoneOf(p.contact),
      challenge_id: p.challengeId,
      code: p.code,
      pin: p.pin,
    },
  });
  markKnownDevicePhone(p.contact);

  // PIN reset sets a new customer_device; open customer_session immediately.
  let session = false;
  try {
    await authLogin(p.contact, p.pin);
    session = true;
  } catch {
    session = false;
  }

  return { session };
}

export async function authMe(): Promise<{ customerId: string }> {
  try {
    const data = await callApi<{ customer_id?: string }>("/customers/sessions/current", {
      method: "GET",
    });
    if (typeof data?.customer_id !== "string" || !data.customer_id) {
      updateSessionCache("unauthenticated");
      throw new AuthApiError(ERROR_MESSAGES.invalid_session, "invalid_session", 401);
    }
    firstName = readSignupGreeting(data.customer_id);
    updateSessionCache("authenticated");
    return { customerId: data.customer_id };
  } catch (err) {
    if (err instanceof AuthApiError && err.status === 401) {
      updateSessionCache("unauthenticated");
    }
    throw err;
  }
}

export async function authLogout(): Promise<void> {
  await callApi<void>("/customers/devices/current", {
    method: "DELETE",
  });
  clearKnownDevicePhone();
  updateSessionCache("unauthenticated");
}
