import { NextResponse, type NextRequest } from "next/server";

/**
 * Backend-for-frontend for the customer API auth.
 * The browser only talks to this route (same origin). Tokens never reach
 * page scripts: they live in httpOnly cookies.
 *
 *   POST start         { phone }                      → { next: "pin" | "choose" }
 *   POST request-code  { phone, intent }              → { challengeId }
 *   POST login         { phone, pin }                 → { ok }   (known device)
 *   POST new-device    { phone, challengeId, code, pin } → { ok }
 *   POST signup        { phone, challengeId, code, pin, name, cpf } → { ok, session }
 *   GET  me                                           → { customerId }
 *   POST logout                                       → { ok }
 */

const API = (process.env.CUSTOMER_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "")
  .trim()
  .replace(/\/+$/, "");

const COOKIE_SESSION = "il_sess";
const COOKIE_DEVICE = "il_dev";
const COOKIE_DEVICE_PHONE = "il_dev_phone";
const DEVICE_MAX_AGE = 60 * 60 * 24 * 400; // browsers cap cookies at 400 days

const PHONE_RE = /^\+55\d{10,11}$/;
// API ids are "<prefix>_<uuid>", e.g. "sgn_0190d5a2-…" for code challenges.
const CHALLENGE_RE = /^[a-z]{2,8}_[0-9a-f-]{36}$/i;
const digits = (n: number) => new RegExp(`^\\d{${n}}$`);

type Json = Record<string, unknown>;

const MESSAGES: Record<string, string> = {
  invalid_data: "Confira os dados digitados e tente de novo.",
  rate_limited: "Muitas tentativas seguidas. Aguarde 1 minuto e tente de novo.",
  unavailable: "O login está indisponível agora. Tente de novo em instantes.",
  disabled: "O login está desligado no servidor no momento.",
  not_configured: "O login ainda não foi configurado neste ambiente.",
  login_failed: "PIN incorreto ou acesso bloqueado. Confira e tente de novo.",
  new_device_failed: "Código ou PIN incorretos. Peça um novo código e tente de novo.",
  signup_rejected:
    "Não deu para criar a conta. O código pode estar errado ou expirado, ou este CPF já tem conta.",
  device_unknown: "Precisamos confirmar este aparelho com um código no WhatsApp.",
  session_missing: "Você não está conectado.",
  forbidden: "Pedido recusado.",
};

function fail(status: number, code: string) {
  return NextResponse.json({ code, message: MESSAGES[code] ?? MESSAGES.unavailable }, { status });
}

/** Map an API error status to our codes. */
function fromApi(status: number, failureCode: string) {
  if (status === 400) return fail(400, "invalid_data");
  if (status === 401) return fail(401, failureCode);
  if (status === 422) return fail(422, failureCode);
  if (status === 429) return fail(429, "rate_limited");
  if (status === 404) return fail(503, "disabled");
  return fail(503, "unavailable");
}

async function callApi(path: string, init: RequestInit = {}) {
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        accept: "application/json",
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...init.headers,
      },
      cache: "no-store",
    });
    const body = res.status === 204 ? null : ((await res.json().catch(() => null)) as Json | null);
    return { status: res.status, body };
  } catch {
    return { status: 503, body: null };
  }
}

const cookieBase = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});

function setSession(res: NextResponse, token: string, expiresIn: number) {
  res.cookies.set(COOKIE_SESSION, token, { ...cookieBase(), maxAge: Math.max(60, expiresIn) });
}

function setDevice(res: NextResponse, token: string, phone: string) {
  res.cookies.set(COOKIE_DEVICE, token, { ...cookieBase(), maxAge: DEVICE_MAX_AGE });
  res.cookies.set(COOKIE_DEVICE_PHONE, phone.replace(/\D/g, ""), {
    ...cookieBase(),
    maxAge: DEVICE_MAX_AGE,
  });
}

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin fetches from older browsers
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  if (!sameOrigin(req)) return fail(403, "forbidden");
  if (!API) return fail(503, "not_configured");

  const body = ((await req.json().catch(() => ({}))) ?? {}) as Json;
  const phone = str(body.phone);
  if (action !== "logout" && !PHONE_RE.test(phone)) return fail(400, "invalid_data");

  const deviceToken = req.cookies.get(COOKIE_DEVICE)?.value;
  // Stored as digits only: "+" is not safe in a cookie value.
  const devicePhone = (req.cookies.get(COOKIE_DEVICE_PHONE)?.value ?? "").replace(/\D/g, "");
  const knownDevice = Boolean(deviceToken) && devicePhone === phone.replace(/\D/g, "");

  switch (action) {
    case "start":
      return NextResponse.json({ next: knownDevice ? "pin" : "choose" });

    case "request-code": {
      const intent = str(body.intent);
      if (intent !== "login" && intent !== "signup") return fail(400, "invalid_data");
      const path = intent === "login" ? "/customers/device-codes" : "/customers/signup-codes";
      const r = await callApi(path, { method: "POST", body: JSON.stringify({ phone }) });
      if (r.status !== 202 || typeof r.body?.challenge_id !== "string") {
        return fromApi(r.status, "unavailable");
      }
      return NextResponse.json({ challengeId: r.body.challenge_id });
    }

    case "login": {
      const pin = str(body.pin);
      if (!digits(4).test(pin)) return fail(400, "invalid_data");
      if (!knownDevice) return fail(409, "device_unknown");
      const r = await callApi("/customers/sessions", {
        method: "POST",
        body: JSON.stringify({ phone, pin, device_token: deviceToken }),
      });
      if (r.status !== 201 || typeof r.body?.session_token !== "string") {
        return fromApi(r.status, "login_failed");
      }
      const res = NextResponse.json({ ok: true });
      setSession(res, r.body.session_token, Number(r.body.expires_in) || 43200);
      return res;
    }

    case "new-device": {
      const challengeId = str(body.challengeId);
      const code = str(body.code);
      const pin = str(body.pin);
      if (!CHALLENGE_RE.test(challengeId) || !digits(6).test(code) || !digits(4).test(pin)) {
        return fail(400, "invalid_data");
      }
      const r = await callApi("/customers/sessions/new-device", {
        method: "POST",
        body: JSON.stringify({ phone, challenge_id: challengeId, code, pin }),
      });
      if (
        r.status !== 201 ||
        typeof r.body?.device_token !== "string" ||
        typeof r.body?.session_token !== "string"
      ) {
        return fromApi(r.status, "new_device_failed");
      }
      const res = NextResponse.json({ ok: true });
      setDevice(res, r.body.device_token, phone);
      setSession(res, r.body.session_token, Number(r.body.expires_in) || 43200);
      return res;
    }

    case "signup": {
      const challengeId = str(body.challengeId);
      const code = str(body.code);
      const pin = str(body.pin);
      const name = str(body.name);
      const cpf = str(body.cpf).replace(/\D/g, "");
      if (
        !CHALLENGE_RE.test(challengeId) ||
        !digits(6).test(code) ||
        !digits(4).test(pin) ||
        name.length < 2 ||
        !digits(11).test(cpf)
      ) {
        return fail(400, "invalid_data");
      }
      const r = await callApi("/customers", {
        method: "POST",
        body: JSON.stringify({ challenge_id: challengeId, code, pin, name, cpf }),
      });
      if (r.status !== 201 || typeof r.body?.device_token !== "string") {
        return fromApi(r.status, "signup_rejected");
      }
      const device = r.body.device_token;
      // Signup returns no session: open one right away with the new device.
      const s = await callApi("/customers/sessions", {
        method: "POST",
        body: JSON.stringify({ phone, pin, device_token: device }),
      });
      const opened = s.status === 201 && typeof s.body?.session_token === "string";
      const res = NextResponse.json({ ok: true, session: opened });
      setDevice(res, device, phone);
      if (opened) setSession(res, s.body!.session_token as string, Number(s.body!.expires_in) || 43200);
      return res;
    }

    case "logout": {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(COOKIE_SESSION, "", { ...cookieBase(), maxAge: 0 });
      return res;
    }

    default:
      return fail(404, "invalid_data");
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const { action } = await params;
  if (action !== "me") return fail(404, "invalid_data");
  if (!API) return fail(503, "not_configured");
  const session = req.cookies.get(COOKIE_SESSION)?.value;
  if (!session) return fail(401, "session_missing");
  const r = await callApi("/customers/me", { headers: { authorization: `Bearer ${session}` } });
  if (r.status === 200 && typeof r.body?.customer_id === "string") {
    return NextResponse.json(
      { customerId: r.body.customer_id },
      { headers: { "cache-control": "no-store" } },
    );
  }
  if (r.status === 401) {
    const res = fail(401, "session_missing");
    res.cookies.set(COOKIE_SESSION, "", { ...cookieBase(), maxAge: 0 });
    return res;
  }
  return fromApi(r.status, "unavailable");
}
