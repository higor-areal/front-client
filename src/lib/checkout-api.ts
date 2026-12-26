import type { TicketBatch } from "@/lib/event-api";
import { apiBaseFor } from "@/lib/api-config";

/**
 * Checkout API.
 *
 * Contract expected from the backend (all JSON, cookie session):
 *   POST /orders                       { event_slug, items: [{ ticket_batch_id, quantity }] }
 *        → 201 { order_id, status: "reserved", total_cents, expires_at }
 *   POST /orders/:id/payments          { method: "pix", buyer: { name, cpf } }
 *        → 201 { payment_id, pix: { copy_paste, expires_at } }
 *   POST /orders/:id/payments          { method: "card", buyer, card_token, installments }
 *        → 201 { payment_id, status: "paid" | "failed", message? }
 *   GET  /orders/:id                   → { order_id, status, expires_at }
 * Errors: { code, message? } — 401 means the session is gone.
 *
 * With NEXT_PUBLIC_API_BASE_URL empty everything runs in example mode.
 */

const API_BASE_URL = apiBaseFor("checkout");

export const isCheckoutPreview = !API_BASE_URL;

/** Real events must never reach the example payment. */
export const SALES_NOT_OPEN_MESSAGE =
  "A compra online deste evento ainda não está disponível.";

export const RESERVATION_MINUTES = 10;
export const PIX_MINUTES = 30;
export const MAX_INSTALLMENTS = 3;

export type OrderStatus =
  | "reserved"
  | "payment_pending"
  | "paid"
  | "expired"
  | "cancelled";

export interface CheckoutLine {
  batch: TicketBatch;
  qty: number;
  unitCents: number;
  totalCents: number;
}

export interface Buyer {
  name: string;
  cpf: string;
}

export interface Order {
  orderId: string;
  status: OrderStatus;
  totalCents: number;
  expiresAt: string;
}

export interface PixCharge {
  paymentId: string;
  copyPaste: string;
  expiresAt: string;
}

export interface CardInput {
  number: string;
  holder: string;
  expiry: string;
  cvv: string;
  installments: number;
}

export class CheckoutError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

const FRIENDLY_ERRORS: Record<string, string> = {
  ticket_batch_unavailable:
    "Um dos ingressos escolhidos acabou ou mudou de lote. Escolha de novo.",
  sales_closed: "As vendas deste evento foram encerradas.",
  event_not_found: "Não encontramos este evento.",
  order_expired: "Sua reserva expirou. Escolha os ingressos de novo.",
  payment_declined:
    "Pagamento recusado pelo banco. Confira os dados ou use outro cartão.",
  invalid_cpf: "CPF inválido. Confira os números.",
  unauthorized: "Sua sessão expirou. Entre de novo para continuar.",
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new CheckoutError(
      "Sem conexão com o servidor. Confira sua internet e tente de novo.",
      "network",
    );
  }
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
    };
    const code =
      data.code ?? (response.status === 401 ? "unauthorized" : "http_error");
    throw new CheckoutError(
      FRIENDLY_ERRORS[code] ??
        data.message ??
        "Não foi possível concluir agora. Tente de novo em instantes.",
      code,
      response.status,
    );
  }
  return (await response.json()) as T;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const minutesFromNow = (m: number) =>
  new Date(Date.now() + m * 60_000).toISOString();

/* ---------- Line items ---------- */

/** Parse `id:qty,id:qty` from the URL. */
export function parseItemsParam(raw?: string): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw) return out;
  for (const part of raw.split(",")) {
    const [id, qtyRaw] = part.split(":");
    const qty = Number(qtyRaw);
    if (id && Number.isInteger(qty) && qty > 0 && qty <= 20) out[id] = qty;
  }
  return out;
}

export function buildLines(
  batches: TicketBatch[],
  wanted: Record<string, number>,
): { lines: CheckoutLine[]; dropped: number } {
  const lines: CheckoutLine[] = [];
  let dropped = 0;
  for (const [id, qty] of Object.entries(wanted)) {
    const batch = batches.find((b) => b.id === id);
    if (!batch || batch.status !== "available") {
      dropped += 1;
      continue;
    }
    const q = Math.min(qty, batch.maxPerOrder);
    const unitCents = batch.priceCents + batch.feeCents;
    lines.push({ batch, qty: q, unitCents, totalCents: unitCents * q });
  }
  return { lines, dropped };
}

/* ---------- Orders & payments ---------- */

export async function createOrder(
  eventSlug: string,
  lines: CheckoutLine[],
): Promise<Order> {
  const totalCents = lines.reduce((s, l) => s + l.totalCents, 0);
  if (isCheckoutPreview) {
    await wait(450);
    return {
      orderId: `demo-${Date.now().toString(36)}`,
      status: "reserved",
      totalCents,
      expiresAt: minutesFromNow(RESERVATION_MINUTES),
    };
  }
  const data = await request<{
    order_id: string;
    status: OrderStatus;
    total_cents: number;
    expires_at: string;
  }>("/orders", {
    method: "POST",
    body: JSON.stringify({
      event_slug: eventSlug,
      items: lines.map((l) => ({
        ticket_batch_id: l.batch.id,
        quantity: l.qty,
      })),
    }),
  });
  return {
    orderId: data.order_id,
    status: data.status,
    totalCents: data.total_cents,
    expiresAt: data.expires_at,
  };
}

function demoPixCode(order: Order) {
  const amount = (order.totalCents / 100).toFixed(2);
  return `00020126580014BR.GOV.BCB.PIX0136exemplo-ingresso-livre-nao-pague520400005303986540${amount.length}${amount}5802BR5913INGRESSOLIVRE6009SAOPAULO62140510${order.orderId.slice(-10).padStart(10, "0")}6304ABCD`;
}

export async function startPix(order: Order, buyer: Buyer): Promise<PixCharge> {
  if (isCheckoutPreview) {
    await wait(700);
    return {
      paymentId: `pix-${order.orderId}`,
      copyPaste: demoPixCode(order),
      expiresAt: minutesFromNow(PIX_MINUTES),
    };
  }
  const data = await request<{
    payment_id: string;
    pix: { copy_paste: string; expires_at: string };
  }>(`/orders/${encodeURIComponent(order.orderId)}/payments`, {
    method: "POST",
    body: JSON.stringify({
      method: "pix",
      buyer: { name: buyer.name.trim(), cpf: onlyDigits(buyer.cpf) },
    }),
  });
  return {
    paymentId: data.payment_id,
    copyPaste: data.pix.copy_paste,
    expiresAt: data.pix.expires_at,
  };
}

/**
 * Card numbers must never reach our servers in clear text: the payment
 * gateway's SDK turns them into a token in the browser. Until the gateway is
 * chosen, card payments only work in example mode.
 */
async function tokenizeCard(card: CardInput): Promise<string> {
  void card;
  throw new CheckoutError(
    "Pagamento com cartão ainda não está disponível. Use o Pix.",
    "card_unavailable",
  );
}

export async function payWithCard(
  order: Order,
  buyer: Buyer,
  card: CardInput,
): Promise<void> {
  if (isCheckoutPreview) {
    await wait(1200);
    if (onlyDigits(card.number).endsWith("0000")) {
      throw new CheckoutError(FRIENDLY_ERRORS.payment_declined, "payment_declined");
    }
    return;
  }
  const cardToken = await tokenizeCard(card);
  const data = await request<{ status: "paid" | "failed"; code?: string }>(
    `/orders/${encodeURIComponent(order.orderId)}/payments`,
    {
      method: "POST",
      body: JSON.stringify({
        method: "card",
        buyer: { name: buyer.name.trim(), cpf: onlyDigits(buyer.cpf) },
        card_token: cardToken,
        installments: card.installments,
      }),
    },
  );
  if (data.status !== "paid") {
    const code = data.code ?? "payment_declined";
    throw new CheckoutError(
      FRIENDLY_ERRORS[code] ?? FRIENDLY_ERRORS.payment_declined,
      code,
    );
  }
}

export async function getOrderStatus(order: Order): Promise<OrderStatus> {
  if (isCheckoutPreview) return order.status;
  const data = await request<{ status: OrderStatus }>(
    `/orders/${encodeURIComponent(order.orderId)}`,
  );
  return data.status;
}

/* ---------- Field helpers ---------- */

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function formatCpf(value: string) {
  const d = onlyDigits(value).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function isValidCpf(value: string) {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

export function formatCardNumber(value: string) {
  return onlyDigits(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function isValidCardNumber(value: string) {
  const d = onlyDigits(value);
  if (d.length < 13 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function cardBrand(value: string): string | null {
  const d = onlyDigits(value);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d))
    return "Elo";
  if (/^(606282|3841)/.test(d)) return "Hipercard";
  return null;
}

export function formatExpiry(value: string) {
  const d = onlyDigits(value).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function isValidExpiry(value: string) {
  const m = /^(\d{2})\/(\d{2})$/.exec(value);
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  return (
    year > now.getFullYear() ||
    (year === now.getFullYear() && month >= now.getMonth() + 1)
  );
}
