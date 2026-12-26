/**
 * Browser side of the real login. Talks only to the site's /api/auth routes.
 * On when NEXT_PUBLIC_API_FEATURES includes "auth".
 */
import { isApiFeatureOn } from "@/lib/api-config";
import { toE164Br } from "@/lib/phone";

export const isAuthLive = isApiFeatureOn("auth");

export class AuthApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AuthApiError";
  }
}

async function call<T>(action: string, body?: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/auth/${action}`, {
      method: body ? "POST" : "GET",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new AuthApiError("Sem conexão. Confira sua internet e tente de novo.", "network", 0);
  }
  const data = (await res.json().catch(() => ({}))) as { code?: string; message?: string } & T;
  if (!res.ok) {
    throw new AuthApiError(
      data.message ?? "Não foi possível continuar agora. Tente de novo.",
      data.code ?? "unavailable",
      res.status,
    );
  }
  return data;
}

const phoneOf = (contact: string) => toE164Br(contact);

export const authStart = (contact: string) =>
  call<{ next: "pin" | "choose" }>("start", { phone: phoneOf(contact) });

export const authRequestCode = (contact: string, intent: "login" | "signup") =>
  call<{ challengeId: string }>("request-code", { phone: phoneOf(contact), intent });

export const authLogin = (contact: string, pin: string) =>
  call<{ ok: true }>("login", { phone: phoneOf(contact), pin });

export const authNewDevice = (contact: string, challengeId: string, code: string, pin: string) =>
  call<{ ok: true }>("new-device", { phone: phoneOf(contact), challengeId, code, pin });

export const authSignup = (p: {
  contact: string;
  challengeId: string;
  code: string;
  pin: string;
  name: string;
  cpf: string;
}) =>
  call<{ ok: true; session: boolean }>("signup", {
    phone: phoneOf(p.contact),
    challengeId: p.challengeId,
    code: p.code,
    pin: p.pin,
    name: p.name,
    cpf: p.cpf,
  });

export const authMe = () => call<{ customerId: string }>("me");

export const authLogout = () => call<{ ok: true }>("logout", {});
