import type { AuthChannel } from "./auth-api";

export interface AuthFlowDraft {
  channel: AuthChannel;
  contact: string;
  verified: boolean;
  verificationToken?: string;
  fullName: string;
  /** Real-API flow: "device" = existing account on a new phone, "signup" = new account. */
  mode?: "device" | "signup";
  challengeId?: string;
  code?: string;
  cpf?: string;
  /** Error to show on the code screen after a later step rejected the code. */
  codeError?: string;
  /** Error to show on the name/CPF screen after signup rejected a field. */
  nameError?: string;
  cpfError?: string;
  codeSentAt?: number;
}

export interface FlowQueryParams {
  event?: string;
  tickets?: string;
  total?: string;
  redirect?: string;
}

const STORAGE_KEY = "il_auth_flow_v1";
const AUTH_DONE_KEY = "il_auth_done";

export function markAuthDone(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(AUTH_DONE_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function hasAuthDone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(AUTH_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function clearAuthDone(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(AUTH_DONE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const DEFAULT_DRAFT: AuthFlowDraft = {
  channel: "whatsapp",
  contact: "",
  verified: false,
  fullName: "",
};

export function sanitizeRelativeRedirect(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\")
  ) {
    return undefined;
  }
  return trimmed;
}

export function readAuthDraft(): AuthFlowDraft {
  if (typeof window === "undefined") return DEFAULT_DRAFT;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DRAFT;
    const parsed = JSON.parse(raw) as Partial<AuthFlowDraft>;
    return {
      channel: parsed.channel === "email" ? "email" : "whatsapp",
      contact: typeof parsed.contact === "string" ? parsed.contact : "",
      verified: Boolean(parsed.verified),
      verificationToken:
        typeof parsed.verificationToken === "string"
          ? parsed.verificationToken
          : undefined,
      fullName: typeof parsed.fullName === "string" ? parsed.fullName : "",
      mode:
        parsed.mode === "device" || parsed.mode === "signup" ? parsed.mode : undefined,
      challengeId: typeof parsed.challengeId === "string" ? parsed.challengeId : undefined,
      code: typeof parsed.code === "string" ? parsed.code : undefined,
      cpf: typeof parsed.cpf === "string" ? parsed.cpf : undefined,
      codeError: typeof parsed.codeError === "string" ? parsed.codeError : undefined,
      nameError: typeof parsed.nameError === "string" ? parsed.nameError : undefined,
      cpfError: typeof parsed.cpfError === "string" ? parsed.cpfError : undefined,
      codeSentAt: typeof parsed.codeSentAt === "number" ? parsed.codeSentAt : undefined,
    };
  } catch {
    return DEFAULT_DRAFT;
  }
}

export function writeAuthDraft(patch: Partial<AuthFlowDraft>): AuthFlowDraft {
  const next: AuthFlowDraft = {
    ...readAuthDraft(),
    ...patch,
  };
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }
  return next;
}

export function clearAuthDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildFlowHref(path: string, query: FlowQueryParams): string {
  const params = new URLSearchParams();
  if (query.event) params.set("event", query.event);
  if (query.tickets) params.set("tickets", query.tickets);
  if (query.total) params.set("total", query.total);
  const safeRedirect = sanitizeRelativeRedirect(query.redirect);
  if (safeRedirect) params.set("redirect", safeRedirect);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
