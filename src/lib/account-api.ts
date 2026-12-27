/**
 * Customer account: who is logged in, their tickets, one ticket with its QR.
 * Contract: CONTRATO-DADOS.md, sections 5.1–5.3.
 *
 * Example mode (login not live): example customer and tickets, plus the
 * tickets "bought" in the example checkout (kept in this browser).
 * Live mode: who-am-I comes from the real login; the ticket calls do not exist
 * in the API yet, so they fail with code "unavailable".
 */

import { clearAuthDone, clearAuthDraft } from "@/lib/auth-flow";
import { authLogout, authMe, AuthApiError, isAuthLive } from "@/lib/customer-auth";
import { getDemoEventDetails, type WristbandColor } from "@/lib/event-api";

export const isAccountPreview = !isAuthLive;

export type TicketStatus = "valid" | "used" | "cancelled" | "refunded";

export interface Customer {
  customerId: string;
  name?: string;
  phone?: string;
  cpfMasked?: string;
  isExample: boolean;
}

export interface TicketEvent {
  slug: string;
  name: string;
  coverUrl?: string;
  startsAt: string;
  endsAt?: string;
  ageRating?: string;
  venueName: string;
  venueCity: string;
  venueAddress: string;
  mapsUrl?: string;
}

export interface Ticket {
  ticketId: string;
  orderId: string;
  status: TicketStatus;
  ticketName: string;
  batchLabel: string;
  color?: WristbandColor;
  holderName: string;
  holderCpfMasked?: string;
  qrPayload: string;
  shortCode: string;
  usedAt?: string;
  entryNotes?: string;
}

export interface EventTickets {
  event: TicketEvent;
  tickets: Ticket[];
}

export interface TicketDetail {
  event: TicketEvent;
  ticket: Ticket;
  /** All of this customer's tickets for the same event, in order. */
  siblings: Pick<Ticket, "ticketId">[];
  isExample: boolean;
}

export class AccountError extends Error {
  constructor(
    message: string,
    readonly code: "unauthorized" | "unavailable" | "ticket_not_found" | "network",
  ) {
    super(message);
    this.name = "AccountError";
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- Who am I ---------- */

export async function getMe(): Promise<Customer> {
  if (isAccountPreview) {
    await wait(250);
    return {
      customerId: "cus-exemplo",
      name: "Cliente Exemplo",
      phone: "+5511984213309",
      cpfMasked: "***.456.789-**",
      isExample: true,
    };
  }
  try {
    const { customerId } = await authMe();
    // The API returns only the id for now (see CONTRATO-DADOS.md 5.1.1).
    return { customerId, isExample: false };
  } catch (err) {
    if (err instanceof AuthApiError && err.status === 401) {
      throw new AccountError("Entre na sua conta para continuar.", "unauthorized");
    }
    throw new AccountError(
      err instanceof Error ? err.message : "Não foi possível carregar sua conta.",
      err instanceof AuthApiError && err.code === "network" ? "network" : "unavailable",
    );
  }
}

export async function logout(): Promise<void> {
  if (isAccountPreview) {
    await wait(200);
    return;
  }
  await authLogout();
  clearAuthDraft();
  clearAuthDone();
}

/* ---------- Example data ---------- */

const PURCHASES_KEY = "il_demo_purchases_v1";
const ENTRY_NOTES =
  "Leve documento com foto. Meia-entrada: leve também o comprovante.";

interface StoredPurchase {
  orderId: string;
  eventSlug: string;
  holderName: string;
  purchasedAt: string;
  items: {
    batchId: string;
    ticketName: string;
    batchLabel: string;
    color?: WristbandColor;
    qty: number;
  }[];
}

const SEED: StoredPurchase = {
  orderId: "ord-exemplo",
  eventSlug: "ev-4821",
  holderName: "Cliente Exemplo",
  purchasedAt: "2026-12-01T12:00:00-03:00",
  items: [
    { batchId: "pista-2", ticketName: "Pista", batchLabel: "2º lote", color: "azul", qty: 2 },
    { batchId: "camarote-1", ticketName: "Camarote", batchLabel: "Lote único", color: "amarelo", qty: 1 },
  ],
};

function readPurchases(): StoredPurchase[] {
  try {
    const raw = window.localStorage.getItem(PURCHASES_KEY);
    const list = raw ? (JSON.parse(raw) as StoredPurchase[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

/** Example checkout: keep the "paid" order so it shows up in Meus ingressos. */
export function recordExamplePurchase(purchase: StoredPurchase): void {
  if (!isAccountPreview) return;
  try {
    const list = readPurchases().filter((p) => p.orderId !== purchase.orderId);
    list.unshift(purchase);
    window.localStorage.setItem(PURCHASES_KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Storage unavailable: the purchase simply won't be listed.
  }
}

function shortCodeFor(id: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += alphabet[(h >>> (i * 4)) & 31];
    h = Math.imul(h ^ i, 16777619);
  }
  return `${out.slice(0, 3)}-${out.slice(3, 7)}`;
}

function examplePurchases(): StoredPurchase[] {
  const stored = readPurchases();
  return stored.length > 0 ? stored : [SEED];
}

function exampleEvent(slug: string): TicketEvent | null {
  const e = getDemoEventDetails(slug);
  if (!e) return null;
  return {
    slug: e.slug,
    name: e.name,
    coverUrl: e.coverUrl,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    ageRating: e.ageRating,
    venueName: e.venue.name,
    venueCity: e.venue.city,
    venueAddress: [e.venue.addressLine, e.venue.district, e.venue.city, e.venue.state]
      .filter(Boolean)
      .join(", "),
    mapsUrl: e.venue.mapsUrl,
  };
}

function exampleGroups(): EventTickets[] {
  const groups = new Map<string, EventTickets>();
  for (const purchase of examplePurchases()) {
    const event = exampleEvent(purchase.eventSlug);
    if (!event) continue;
    const group = groups.get(event.slug) ?? { event, tickets: [] };
    for (const item of purchase.items) {
      for (let n = 1; n <= item.qty; n++) {
        const ticketId = `tkt-${purchase.orderId}-${item.batchId}-${n}`;
        group.tickets.push({
          ticketId,
          orderId: purchase.orderId,
          status: "valid",
          ticketName: item.ticketName,
          batchLabel: item.batchLabel,
          color: item.color,
          holderName: purchase.holderName,
          holderCpfMasked: "***.456.789-**",
          qrPayload: `INGRESSO-LIVRE-EXEMPLO-NAO-VALE-PARA-ENTRADA:${ticketId}`,
          shortCode: shortCodeFor(ticketId),
          entryNotes: ENTRY_NOTES,
        });
      }
    }
    groups.set(event.slug, group);
  }
  return [...groups.values()];
}

function isPast(event: TicketEvent, now = Date.now()): boolean {
  const end = event.endsAt
    ? new Date(event.endsAt).getTime()
    : new Date(event.startsAt).getTime() + 12 * 3_600_000;
  return end < now;
}

/* ---------- Tickets ---------- */

const UNAVAILABLE =
  "A lista de ingressos ainda não está disponível por aqui. Ela aparece assim que a emissão de ingressos for ligada.";

export async function listMyTickets(when: "upcoming" | "past"): Promise<EventTickets[]> {
  if (!isAccountPreview) throw new AccountError(UNAVAILABLE, "unavailable");
  await wait(350);
  return exampleGroups()
    .filter((g) => isPast(g.event) === (when === "past"))
    .sort((a, b) => {
      const diff = new Date(a.event.startsAt).getTime() - new Date(b.event.startsAt).getTime();
      return when === "past" ? -diff : diff;
    });
}

export async function getTicket(ticketId: string): Promise<TicketDetail> {
  if (!isAccountPreview) {
    await getMe(); // no session → "unauthorized" → login, then back here
    throw new AccountError(UNAVAILABLE, "unavailable");
  }
  await wait(250);
  for (const group of exampleGroups()) {
    const ticket = group.tickets.find((t) => t.ticketId === ticketId);
    if (ticket) {
      return {
        event: group.event,
        ticket,
        siblings: group.tickets.map((t) => ({ ticketId: t.ticketId })),
        isExample: true,
      };
    }
  }
  throw new AccountError("Não encontramos este ingresso na sua conta.", "ticket_not_found");
}

export function formatPhoneBr(e164?: string): string | undefined {
  const d = e164?.replace(/\D/g, "").replace(/^55/, "");
  if (!d || d.length < 10) return undefined;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  return rest.length === 9
    ? `+55 (${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`
    : `+55 (${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
}
