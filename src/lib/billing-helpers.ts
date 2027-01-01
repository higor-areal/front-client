export type OrderActivityStatus = "paid" | "pending" | "refunded" | "cancelled";

export interface SavedCard {
  id: string;
  brand: string;
  label: string;
  holderName: string;
  last4: string;
  expMonth: string;
  expYear: string;
  isDefault: boolean;
  addedAt: string;
}

export interface OrderActivity {
  id: string;
  orderCode: string;
  eventName: string;
  eventSlug?: string;
  dateIso: string;
  amountCents: number;
  status: OrderActivityStatus;
  paymentLabel: string;
  itemsSummary: string;
  cardId?: string;
}

const TZ = "America/Sao_Paulo";

const activityDateFmt = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: TZ,
});

const activityTimeFmt = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});

export function formatAmountPlain(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatAmountBrl(cents: number): string {
  return `R$ ${formatAmountPlain(cents)}`;
}

export function formatActivityTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const dayMonth = activityDateFmt.format(date).replace(/\.$/, "");
  const time = activityTimeFmt.format(date);
  return `${dayMonth}. às ${time}`;
}

export function formatShortDayMonth(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${activityDateFmt.format(date).replace(/\.$/, "")}.`;
}

export function parseCardExpiry(expiry: string): { expMonth: string; expYear: string } | null {
  const m = /^(\d{2})\/(\d{2})$/.exec(expiry.trim());
  if (!m) return null;
  const month = Number(m[1]);
  if (month < 1 || month > 12) return null;
  return { expMonth: m[1], expYear: m[2] };
}

export const orderStatusLabels: Record<OrderActivityStatus, string> = {
  paid: "Aprovado",
  pending: "Pendente",
  refunded: "Reembolsado",
  cancelled: "Cancelado",
};

export function filterOrdersByTab(
  orders: OrderActivity[],
  filter: "all" | "paid" | "other",
): OrderActivity[] {
  if (filter === "all") return orders;
  if (filter === "paid") return orders.filter((o) => o.status === "paid");
  return orders.filter((o) => o.status !== "paid");
}

export function setDefaultCardInList(cards: SavedCard[], cardId: string): SavedCard[] {
  if (!cards.some((c) => c.id === cardId)) return cards;
  return cards.map((c) => ({ ...c, isDefault: c.id === cardId }));
}

export function removeCardFromList(cards: SavedCard[], cardId: string): SavedCard[] {
  const next = cards.filter((c) => c.id !== cardId);
  if (next.length > 0 && !next.some((c) => c.isDefault)) {
    next[0] = { ...next[0], isDefault: true };
  }
  return next;
}
