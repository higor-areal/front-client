import { getDemoEventSummary } from "./event-api";
import { stripDigits, toE164Br } from "./phone";

export type AuthChannel = "whatsapp" | "email";
export type VerificationPurpose = "signup" | "recovery";

export interface EventContextSummary {
  ref: string;
  name: string;
  dateLabel: string;
  venue: string;
  ticketCountLabel?: string;
  totalLabel?: string;
  coverUrl?: string;
  badgeCode: string;
  isExample: boolean;
}

export interface CheckContactPayload {
  channel: AuthChannel;
  identifier: string;
}

export interface CheckContactResult {
  exists: boolean;
  codeSent?: boolean;
}

export interface SendCodePayload {
  channel: AuthChannel;
  identifier: string;
  purpose: VerificationPurpose;
}

export interface VerifyCodePayload {
  channel: AuthChannel;
  identifier: string;
  code: string;
  purpose: VerificationPurpose;
}

export interface VerifyCodeResult {
  verified: boolean;
  verificationToken?: string;
}

export interface LoginPayload {
  channel: AuthChannel;
  identifier: string;
  pin: string;
  eventRef?: string;
}

export interface SignupPayload {
  name: string;
  channel: AuthChannel;
  identifier: string;
  pin: string;
  verificationToken?: string;
  eventRef?: string;
}

export interface ResetPinPayload {
  channel: AuthChannel;
  identifier: string;
  newPin: string;
  verificationToken?: string;
  eventRef?: string;
}

export interface AuthSuccessResult {
  mode: "api" | "preview";
  customerName: string;
  identifier: string;
  redirectTo: string;
}

// Legacy contract (/auth/check-contact, /auth/login…) never existed in the API.
// Real login goes through src/lib/customer-auth.ts; this file is example mode only.
const API_BASE_URL = "";

const GOOGLE_AUTH_URL = process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL ?? "";

function normalizeIdentifier(channel: AuthChannel, identifier: string): string {
  return channel === "whatsapp"
    ? toE164Br(identifier)
    : identifier.trim().toLowerCase();
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      message?: string;
      error?: string;
    };
    if (data.message) return data.message;
    if (data.error) return data.error;
  } catch {
    // Fallback to HTTP status wording
  }
  if (response.status === 401) {
    return "PIN incorreto ou conta não encontrada. Confira os dados ou clique em Esqueci meu PIN.";
  }
  if (response.status === 400 || response.status === 422) {
    return "Código inválido ou expirado. Confira os 6 dígitos ou solicite um novo envio.";
  }
  if (response.status === 429) {
    return "Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.";
  }
  return "Não foi possível conectar ao servidor agora. Tente novamente em instantes.";
}

export async function checkContact(
  payload: CheckContactPayload,
): Promise<CheckContactResult> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 340));
    if (payload.channel === "whatsapp") {
      const digits = stripDigits(payload.identifier);
      const lastDigit = Number(digits[digits.length - 1] ?? "1");
      const exists = lastDigit % 2 === 1;
      return { exists, codeSent: !exists };
    }
    const exists = !normalized.includes("novo");
    return { exists, codeSent: !exists };
  }

  const response = await fetch(`${API_BASE_URL}/auth/check-contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      channel: payload.channel,
      identifier: normalized,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json()) as CheckContactResult;
  return {
    exists: Boolean(data.exists),
    codeSent: data.codeSent,
  };
}

export async function sendVerificationCode(
  payload: SendCodePayload,
): Promise<{ sent: boolean }> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 320));
    return { sent: true };
  }

  const response = await fetch(`${API_BASE_URL}/auth/send-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      channel: payload.channel,
      identifier: normalized,
      purpose: payload.purpose,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return { sent: true };
}

export async function verifyCode(
  payload: VerifyCodePayload,
): Promise<VerifyCodeResult> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 360));
    if (payload.code === "000000") {
      throw new Error(
        "Código incorreto ou expirado. Confira os 6 dígitos ou reenvie um novo código.",
      );
    }
    return {
      verified: true,
      verificationToken: "preview-verified-token",
    };
  }

  const response = await fetch(`${API_BASE_URL}/auth/verify-code`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      channel: payload.channel,
      identifier: normalized,
      code: payload.code,
      purpose: payload.purpose,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json().catch(() => ({}))) as {
    verified?: boolean;
    verificationToken?: string;
  };

  return {
    verified: data.verified ?? true,
    verificationToken: data.verificationToken,
  };
}

export async function loginWithPin(
  payload: LoginPayload,
): Promise<AuthSuccessResult> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);
  const destination = payload.eventRef
    ? `/checkout?event=${encodeURIComponent(payload.eventRef)}`
    : "/perfil";

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 380));
    if (payload.pin === "0000") {
      throw new Error(
        "PIN incorreto. Confira os 4 dígitos ou use Esqueci meu PIN para redefinir.",
      );
    }
    return {
      mode: "preview",
      customerName:
        payload.channel === "email" ? normalized.split("@")[0] : "Cliente",
      identifier: normalized,
      redirectTo: destination,
    };
  }

  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      channel: payload.channel,
      identifier: normalized,
      pin: payload.pin,
      eventRef: payload.eventRef,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json().catch(() => ({}))) as {
    user?: { name?: string };
    redirectTo?: string;
  };

  return {
    mode: "api",
    customerName: data.user?.name ?? "Cliente",
    identifier: normalized,
    redirectTo: data.redirectTo ?? destination,
  };
}

export async function signupQuick(
  payload: SignupPayload,
): Promise<AuthSuccessResult> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);
  const destination = payload.eventRef
    ? `/checkout?event=${encodeURIComponent(payload.eventRef)}`
    : "/perfil";

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return {
      mode: "preview",
      customerName: payload.name.trim(),
      identifier: normalized,
      redirectTo: destination,
    };
  }

  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      name: payload.name.trim(),
      channel: payload.channel,
      identifier: normalized,
      pin: payload.pin,
      verificationToken: payload.verificationToken,
      eventRef: payload.eventRef,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json().catch(() => ({}))) as {
    redirectTo?: string;
  };

  return {
    mode: "api",
    customerName: payload.name.trim(),
    identifier: normalized,
    redirectTo: data.redirectTo ?? destination,
  };
}

export async function resetPin(
  payload: ResetPinPayload,
): Promise<AuthSuccessResult> {
  const normalized = normalizeIdentifier(payload.channel, payload.identifier);
  const destination = payload.eventRef
    ? `/checkout?event=${encodeURIComponent(payload.eventRef)}`
    : "/perfil";

  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return {
      mode: "preview",
      customerName: "Cliente",
      identifier: normalized,
      redirectTo: destination,
    };
  }

  const response = await fetch(`${API_BASE_URL}/auth/reset-pin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      channel: payload.channel,
      identifier: normalized,
      newPin: payload.newPin,
      verificationToken: payload.verificationToken,
      eventRef: payload.eventRef,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = (await response.json().catch(() => ({}))) as {
    user?: { name?: string };
    redirectTo?: string;
  };

  return {
    mode: "api",
    customerName: data.user?.name ?? "Cliente",
    identifier: normalized,
    redirectTo: data.redirectTo ?? destination,
  };
}

export function buildGoogleAuthUrl(
  eventRef?: string,
  redirectTo?: string,
): string | null {
  const base =
    GOOGLE_AUTH_URL || (API_BASE_URL ? `${API_BASE_URL}/auth/google` : "");
  if (!base) return null;
  const params = new URLSearchParams();
  if (eventRef) params.set("event", eventRef);
  if (redirectTo) params.set("redirect", redirectTo);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export function resolveEventContext(
  eventRef?: string,
  tickets?: string,
  total?: string,
): EventContextSummary | null {
  if (!eventRef || !eventRef.trim()) return null;

  const rawRef = eventRef.trim();
  const cleanRef = rawRef.split(/https?:\/\//i)[0].trim();
  if (!cleanRef || cleanRef.length > 64) return null;

  const qty = tickets && /^\d+$/.test(tickets) ? Number(tickets) : 2;
  const ticketCountLabel = qty === 1 ? "1 ingresso" : `${qty} ingressos`;

  const demo = getDemoEventSummary(cleanRef);
  if (demo) {
    return {
      ref: cleanRef,
      name: demo.name,
      dateLabel: demo.shortDateLabel,
      venue: demo.venue,
      ticketCountLabel,
      totalLabel: total || undefined,
      coverUrl: demo.coverUrl,
      badgeCode: "FH",
      isExample: true,
    };
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(cleanRef)) return null;

  const initials =
    cleanRef
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(0, 2)
      .toUpperCase() || "EV";

  return {
    ref: cleanRef,
    name: `Evento ${cleanRef}`,
    dateLabel: "Reserva vinculada ao link",
    venue: "Ingressos mantidos",
    ticketCountLabel: tickets ? ticketCountLabel : undefined,
    totalLabel: total || undefined,
    badgeCode: initials,
    isExample: false,
  };
}
