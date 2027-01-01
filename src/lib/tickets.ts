import type { EventDetails, WristbandColor } from "./event-api";

export type TicketPeriod = "upcoming" | "past";
export type TicketStatus =
  | "valid" | "refund_requested" | "used" | "expired"
  | "cancelled" | "refund_approved" | "refunded";

type EventStatus = NonNullable<EventDetails["status"]>;

interface EventSummary {
  event_id: string;
  slug: string;
  name: string;
  starts_at: string;
  ends_at: string;
}

export interface GuestNotice {
  guest_invite_id: string;
  promoter_name: string;
  quantity: number;
  /** Conservar o texto original para o PUT, inclusive os microssegundos. */
  entry_deadline_at: string;
  event: EventSummary;
}

export interface ApiTicket {
  ticket_id: string;
  kind: "paid" | "guest_list";
  status: TicketStatus;
  checked_in_at: string | null;
  ticket_type_name: string | null;
  entry_deadline_at: string | null;
  message: string | null;
  event: EventSummary & {
    status: EventStatus;
    venue: { name: string; city: string; uf: string };
    cover: { desktop?: string; og?: string; mobile?: string } | null;
  };
}

export interface TicketEvent {
  id: string;
  slug: string;
  name: string;
  status: EventStatus;
  coverUrl?: string;
  startsAt: string;
  endsAt?: string;
  ageRating?: string;
  venueName: string;
  venueAddress: string;
  mapsUrl?: string;
}

export interface Ticket {
  ticketId: string;
  kind: ApiTicket["kind"];
  status: TicketStatus;
  ticketName: string;
  usedAt?: string;
  deadline?: string;
  entryNotes?: string;
  // Dados adicionais disponíveis no checkout de exemplo.
  orderId?: string;
  batchLabel?: string;
  color?: WristbandColor;
  holderName?: string;
  holderCpfMasked?: string;
  shortCode?: string;
}

export interface EventTickets {
  event: TicketEvent;
  tickets: Ticket[];
}

export interface TicketPage {
  groups: EventTickets[];
  nextCursor: string | null;
}

export function mapTicket(item: ApiTicket): { event: TicketEvent; ticket: Ticket } {
  const { event, kind } = item;
  const { venue, cover } = event;
  return {
    event: {
      id: event.event_id,
      slug: event.slug,
      name: event.name,
      status: event.status,
      startsAt: event.starts_at,
      endsAt: event.ends_at,
      coverUrl: cover?.desktop ?? cover?.og ?? cover?.mobile,
      venueName: venue.name,
      venueAddress: [venue.city, venue.uf].filter(Boolean).join(" · "),
    },
    ticket: {
      ticketId: item.ticket_id,
      kind,
      status: item.status,
      ticketName: kind === "guest_list" ? "Lista free" : item.ticket_type_name || "Ingresso",
      usedAt: item.checked_in_at ?? undefined,
      deadline: item.entry_deadline_at ?? undefined,
      entryNotes: item.message ?? undefined,
    },
  };
}

// Uma página pode começar no meio de um evento. Se a data mudar, o mesmo
// ingresso pode aparecer de novo. Mantemos a ordem da API e o estado mais novo.
export function groupTickets(items: ApiTicket[], previous: EventTickets[] = []): EventTickets[] {
  const groups = new Map(previous.map(({ event, tickets }) => [
    event.id, { event, tickets: new Map(tickets.map((t) => [t.ticketId, t])) },
  ]));
  for (const item of items) {
    const { event, ticket } = mapTicket(item);
    const tickets = groups.get(event.id)?.tickets ?? new Map<string, Ticket>();
    tickets.set(ticket.ticketId, ticket);
    groups.set(event.id, { event, tickets });
  }
  return Array.from(groups.values(), ({ event, tickets }) => ({ event, tickets: [...tickets.values()] }));
}

export function eventWarning(status: EventStatus): string | undefined {
  if (status === "cancelling") return "Evento em cancelamento";
  if (status === "cancelled") return "Evento cancelado";
}

export function canShowQr(event: TicketEvent, ticket: Ticket): boolean {
  return event.status === "published" &&
    (ticket.status === "valid" || ticket.status === "refund_requested");
}

export function isTicketValid(event: TicketEvent, ticket: Ticket, past = false): boolean {
  return !past && canShowQr(event, ticket);
}

export function partitionTickets(
  event: TicketEvent,
  tickets: Ticket[],
  past = false,
): { valid: Ticket[]; invalid: Ticket[] } {
  const valid: Ticket[] = [];
  const invalid: Ticket[] = [];
  for (const ticket of tickets) {
    if (isTicketValid(event, ticket, past)) valid.push(ticket);
    else invalid.push(ticket);
  }
  return { valid, invalid };
}

/**
 * Resolve sempre a lista atual de ingressos irmãos do mesmo evento a partir da
 * seleção ativa ou das listas em cache no perfil, evitando que um pré-carregamento
 * anterior ao clique congele `siblings: []` no cache em memória.
 */
export function resolveEventSiblings(
  eventId: string,
  ticketId: string,
  selection?: { eventId: string; siblings: Pick<Ticket, "ticketId">[] },
  cachedPages: { page?: TicketPage; past: boolean }[] = [],
  fallback: Pick<Ticket, "ticketId">[] = [],
): Pick<Ticket, "ticketId">[] {
  if (
    selection &&
    selection.eventId === eventId &&
    selection.siblings.some((s) => s.ticketId === ticketId)
  ) {
    return selection.siblings;
  }
  for (const { page, past } of cachedPages) {
    const group = page?.groups.find(
      (g) => g.event.id === eventId && g.tickets.some((t) => t.ticketId === ticketId),
    );
    if (group) {
      const { valid, invalid } = partitionTickets(group.event, group.tickets, past);
      return [...valid, ...invalid].map(({ ticketId: id }) => ({ ticketId: id }));
    }
  }
  return fallback;
}

export const ticketLabels: Record<TicketStatus, string> = {
  valid: "Ingresso válido",
  refund_requested: "Estorno solicitado",
  used: "Ingresso usado",
  expired: "Ingresso expirado",
  cancelled: "Ingresso cancelado",
  refund_approved: "Estorno aprovado",
  refunded: "Ingresso reembolsado",
};

export function ticketQuery(period: TicketPeriod, cursor?: string): string {
  const params = new URLSearchParams({ period, limit: "20" });
  if (cursor) params.set("cursor", cursor);
  return `/customers/tickets?${params}`;
}

export function seenRequest(notice: GuestNotice) {
  return {
    path: `/customers/guest-notices/${encodeURIComponent(notice.guest_invite_id)}/seen`,
    body: { entry_deadline_at: notice.entry_deadline_at },
  };
}

/** Quantidade de ingressos exibidos saindo do envelope (até 5, mesmo para convites de 6 a 10). */
export function visibleTicketCount(quantity: number): number {
  if (!Number.isFinite(quantity) || quantity <= 1) return 1;
  return Math.min(Math.floor(quantity), 5);
}
