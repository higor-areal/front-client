import { clearAuthDone, clearAuthDraft } from "@/lib/auth-flow";
import { authLogout, authMe, AuthApiError, callApi, isAuthLive } from "@/lib/customer-auth";
import { getDemoEventDetails, type WristbandColor } from "@/lib/event-api";
import {
  groupTickets, mapTicket, resolveEventSiblings, seenRequest, ticketQuery,
  type ApiTicket, type EventTickets, type GuestNotice, type Ticket,
  type TicketEvent, type TicketPage, type TicketPeriod,
} from "@/lib/tickets";
import { MemoryTtlCache } from "@/lib/ticket-cache";

export const isAccountPreview = !isAuthLive;
export const EXAMPLE_CUSTOMER = "Bia Exemplo";

export interface Customer {
  customerId: string;
  name?: string;
  phone?: string;
  cpfMasked?: string;
  isExample: boolean;
}

export interface TicketDetail {
  event: TicketEvent;
  ticket: Ticket;
  /** Ingressos deste evento carregados no perfil. */
  siblings: Pick<Ticket, "ticketId">[];
  isExample: boolean;
}

export interface CachedTicketView {
  detail: TicketDetail;
  qrPayload?: string;
}

const meCache = new MemoryTtlCache<Customer>();
const ticketListCache = new MemoryTtlCache<TicketPage>();
const guestNoticesCache = new MemoryTtlCache<GuestNotice[]>();
const ticketCache = new MemoryTtlCache<TicketDetail>();
const qrPayloadCache = new MemoryTtlCache<string>();
export const qrImageCache = new MemoryTtlCache<string>();

const cacheClearListeners = new Set<() => void>();

export function onClearAccountCaches(listener: () => void): void {
  cacheClearListeners.add(listener);
}

export function clearTicketCaches(): void {
  meCache.clear();
  ticketListCache.clear();
  guestNoticesCache.clear();
  ticketCache.clear();
  qrPayloadCache.clear();
  qrImageCache.clear();
  for (const listener of cacheClearListeners) listener();
}

export function getCachedMe(): Customer | undefined {
  return meCache.get("me");
}

export function getCachedTicketList(period: TicketPeriod): TicketPage | undefined {
  return ticketListCache.get(period);
}

export function getCachedGuestNotices(): GuestNotice[] | undefined {
  return guestNoticesCache.get("notices");
}

export function invalidateTicketCache(ticketId: string): void {
  ticketCache.delete(ticketId);
  qrPayloadCache.delete(ticketId);
  qrImageCache.delete(ticketId);
}

/** Invalida listas e detalhes em memória quando chega um novo convite para a conta. */
export function invalidateTicketsOnInvite(): void {
  ticketListCache.clear();
  ticketCache.clear();
  selection = undefined;
}

// Ao voltar da autenticação, a marca anterior não pode desviar o novo login.
export function loginIfExpired(error: unknown, destination: string): boolean {
  if (!(error instanceof AuthApiError) || error.status !== 401) return false;
  clearTicketCaches();
  clearAuthDone();
  window.location.replace(`/entrar?redirect=${encodeURIComponent(destination)}`);
  return true;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* ---------- Who am I ---------- */

async function fetchMe(): Promise<Customer> {
  if (isAccountPreview) {
    await wait(250);
    return {
      customerId: "cus-exemplo",
      name: EXAMPLE_CUSTOMER,
      phone: "+5511984213309",
      cpfMasked: "***.456.789-**",
      isExample: true,
    };
  }
  const { customerId } = await authMe();
  return { customerId, isExample: false };
}

export function getMe(options?: { force?: boolean }): Promise<Customer> {
  return meCache.load("me", fetchMe, options);
}

export async function logout(): Promise<void> {
  if (isAccountPreview) {
    clearTicketCaches();
    await wait(200);
    return;
  }
  await authLogout();
  selection = undefined;
  clearTicketCaches();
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
  holderName: EXAMPLE_CUSTOMER,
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
    ticketListCache.clear();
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
    id: e.slug,
    slug: e.slug,
    status: "published",
    name: e.name,
    coverUrl: e.coverUrl,
    startsAt: e.startsAt,
    endsAt: e.endsAt,
    ageRating: e.ageRating,
    venueName: e.venue.name,
    venueAddress: [e.venue.addressLine, e.venue.district, e.venue.city, e.venue.state]
      .filter(Boolean)
      .join(", "),
    mapsUrl: e.venue.mapsUrl,
  };
}

function exampleGroups(): EventTickets[] {
  const groups = new Map<string, EventTickets>();
  const purchases = examplePurchases();
  for (const purchase of purchases) {
    const event = exampleEvent(purchase.eventSlug);
    if (!event) continue;
    const group = groups.get(event.slug) ?? { event, tickets: [] };
    for (const item of purchase.items) {
      for (let n = 1; n <= item.qty; n++) {
        const ticketId = `tkt-${purchase.orderId}-${item.batchId}-${n}`;
        group.tickets.push({
          ticketId,
          orderId: purchase.orderId,
          kind: "paid",
          status: "valid",
          ticketName: item.ticketName,
          batchLabel: item.batchLabel,
          color: item.color,
          holderName: purchase.holderName,
          holderCpfMasked: "***.456.789-**",
          shortCode: shortCodeFor(ticketId),
          entryNotes: ENTRY_NOTES,
        });
      }
    }
    groups.set(event.slug, group);
  }
  const seed = groups.get(SEED.eventSlug);
  if (seed && purchases[0] === SEED) {
    seed.tickets.unshift({
      ticketId: "tkt-exemplo-lista",
      kind: "guest_list",
      ticketName: "Lista free",
      status: "valid",
      deadline: exampleDeadline(seed.event.startsAt),
      entryNotes: "Apresente seu documento com foto na entrada.",
    });
    seed.tickets.push(
      {
        ticketId: "tkt-exemplo-usado",
        kind: "guest_list",
        ticketName: "Lista free",
        status: "used",
        usedAt: new Date(Date.now() - 3_600_000).toISOString(),
        deadline: exampleDeadline(seed.event.startsAt),
      },
      {
        ticketId: "tkt-exemplo-expirado",
        kind: "guest_list",
        ticketName: "Lista free",
        status: "expired",
        deadline: exampleDeadline(seed.event.startsAt),
      },
    );
  }
  return [...groups.values()];
}

function isPast(event: TicketEvent, now = Date.now()): boolean {
  const end = event.endsAt
    ? new Date(event.endsAt).getTime()
    : new Date(event.startsAt).getTime() + 12 * 3_600_000;
  return end < now;
}

/* ---------- Ingressos ---------- */

async function fetchTicketPage(
  period: TicketPeriod,
  signal: AbortSignal,
  previous?: TicketPage,
): Promise<TicketPage> {
  if (isAccountPreview) {
    await wait(350);
    const groups = exampleGroups()
      .filter((g) => isPast(g.event) === (period === "past"))
      .sort((a, b) => {
        const diff = Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt);
        return period === "past" ? -diff : diff;
      });
    return { groups, nextCursor: null };
  }

  const cursor = previous?.nextCursor;
  try {
    const data = await callApi<{ items: ApiTicket[]; next_cursor: string | null }>(
      ticketQuery(period, cursor ?? undefined), { signal },
    );
    return { groups: groupTickets(data.items, previous?.groups), nextCursor: data.next_cursor };
  } catch (error) {
    if (cursor && error instanceof AuthApiError && error.code === "invalid_cursor") {
      return fetchTicketPage(period, signal);
    }
    throw error;
  }
}

export async function listMyTickets(
  period: TicketPeriod,
  signal: AbortSignal,
  previous?: TicketPage,
  options?: { force?: boolean },
): Promise<TicketPage> {
  if (previous) {
    const page = await fetchTicketPage(period, signal, previous);
    ticketListCache.set(period, page);
    return page;
  }
  return ticketListCache.load(period, () => fetchTicketPage(period, signal), options);
}

// Só os IDs da seleção atual ficam em memória para as setas. Cada abertura
// consulta novamente o ingresso e o QR, inclusive ao alternar entre eles.
let selection: { eventId: string; siblings: { ticketId: string }[] } | undefined;

export function selectTicketGroup(group: EventTickets): void {
  selection = {
    eventId: group.event.id,
    siblings: group.tickets.map(({ ticketId }) => ({ ticketId })),
  };
}

const ticketPath = (id: string) => `/customers/tickets/${encodeURIComponent(id)}`;

function withCurrentSiblings(detail: TicketDetail): TicketDetail {
  const siblings = resolveEventSiblings(
    detail.event.id,
    detail.ticket.ticketId,
    selection,
    [
      { page: ticketListCache.get("upcoming"), past: false },
      { page: ticketListCache.get("past"), past: true },
    ],
    detail.siblings,
  );
  if (siblings === detail.siblings) return detail;
  return { ...detail, siblings };
}

async function fetchTicket(ticketId: string, signal?: AbortSignal): Promise<TicketDetail> {
  if (!isAccountPreview) {
    const data = await callApi<ApiTicket>(ticketPath(ticketId), { signal });
    const { event, ticket } = mapTicket(data);
    return withCurrentSiblings({ event, ticket, siblings: [], isExample: false });
  }
  await wait(160);
  for (const group of exampleGroups()) {
    const ticket = group.tickets.find((t) => t.ticketId === ticketId);
    if (ticket) {
      return withCurrentSiblings({
        event: group.event,
        ticket,
        siblings: group.tickets.map((t) => ({ ticketId: t.ticketId })),
        isExample: true,
      });
    }
  }
  throw new AuthApiError("Não encontramos este ingresso na sua conta.", "ticket_not_found", 404);
}

export function getCachedTicket(ticketId: string): TicketDetail | undefined {
  const detail = ticketCache.get(ticketId);
  return detail ? withCurrentSiblings(detail) : undefined;
}

export function getCachedTicketQr(ticketId: string): string | undefined {
  return qrPayloadCache.get(ticketId);
}

export async function getTicket(
  ticketId: string,
  signal?: AbortSignal,
  options?: { force?: boolean },
): Promise<TicketDetail> {
  const detail = await ticketCache.load(ticketId, () => fetchTicket(ticketId, signal), options);
  return withCurrentSiblings(detail);
}

async function fetchTicketQr(ticketId: string, signal?: AbortSignal): Promise<string> {
  if (isAccountPreview) return `INGRESSO-LIVRE-EXEMPLO-NAO-VALE-PARA-ENTRADA:${ticketId}`;
  const data = await callApi<{ qr: string }>(`${ticketPath(ticketId)}/qr`, { signal });
  if (!data?.qr || typeof data.qr !== "string") throw new Error("QR Code indisponível.");
  return data.qr;
}

export function getTicketQr(
  ticketId: string,
  signal?: AbortSignal,
  options?: { force?: boolean },
): Promise<string> {
  return qrPayloadCache.load(ticketId, () => fetchTicketQr(ticketId, signal), options);
}

/* ---------- Avisos de Lista Free ---------- */

function exampleDeadline(start: string): string {
  return new Date(Date.parse(start) + 3_600_000).toISOString();
}

let exampleSeen = false;

async function fetchGuestNotices(signal: AbortSignal): Promise<GuestNotice[]> {
  if (isAccountPreview) {
    const event = exampleEvent(SEED.eventSlug);
    if (!event || exampleSeen || readPurchases().length) return [];
    let quantity = 1;
    if (typeof window !== "undefined") {
      const q = Number(new URLSearchParams(window.location.search).get("qtd"));
      if (Number.isInteger(q) && q >= 1 && q <= 10) quantity = q;
    }
    return [{
      guest_invite_id: "convite-exemplo",
      promoter_name: "Coletivo Horizonte",
      quantity,
      entry_deadline_at: exampleDeadline(event.startsAt),
      event: {
        event_id: event.id, slug: event.slug, name: event.name,
        starts_at: event.startsAt, ends_at: event.endsAt ?? event.startsAt,
      },
    }];
  }
  const data = await callApi<{ items: GuestNotice[] }>("/customers/guest-notices", { signal });
  return data?.items ?? [];
}

export function listGuestNotices(
  signal: AbortSignal,
  options?: { force?: boolean },
): Promise<GuestNotice[]> {
  return guestNoticesCache.load("notices", () => fetchGuestNotices(signal), options);
}

export async function markGuestNoticeSeen(notice: GuestNotice): Promise<void> {
  if (isAccountPreview) {
    exampleSeen = true;
  } else {
    const { path, body } = seenRequest(notice);
    await callApi<void>(path, { method: "PUT", body, signal: AbortSignal.timeout(8000) });
  }
  const cached = guestNoticesCache.get("notices");
  if (cached) {
    guestNoticesCache.set(
      "notices",
      cached.filter((n) =>
        n.guest_invite_id !== notice.guest_invite_id ||
        n.entry_deadline_at !== notice.entry_deadline_at,
      ),
    );
  }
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
