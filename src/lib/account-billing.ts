import { EXAMPLE_CUSTOMER, isAccountPreview, onClearAccountCaches } from "@/lib/account-api";
import {
  filterOrdersByTab,
  formatActivityTimestamp,
  formatAmountBrl,
  formatAmountPlain,
  formatShortDayMonth,
  orderStatusLabels,
  parseCardExpiry,
  removeCardFromList,
  setDefaultCardInList,
  type OrderActivity,
  type OrderActivityStatus,
  type SavedCard,
} from "@/lib/billing-helpers";
import { cardBrand, onlyDigits } from "@/lib/checkout-api";
import { MemoryTtlCache } from "@/lib/ticket-cache";

export {
  filterOrdersByTab,
  formatActivityTimestamp,
  formatAmountBrl,
  formatAmountPlain,
  formatShortDayMonth,
  orderStatusLabels,
  parseCardExpiry,
  type OrderActivity,
  type OrderActivityStatus,
  type SavedCard,
};

export interface BillingCollection<T> {
  items: T[];
  available: boolean;
  isExample: boolean;
}

const cardsCache = new MemoryTtlCache<SavedCard[]>();
const ordersCache = new MemoryTtlCache<OrderActivity[]>();

export function clearBillingCaches(): void {
  cardsCache.clear();
  ordersCache.clear();
}

onClearAccountCaches(clearBillingCaches);

const INITIAL_PREVIEW_CARDS: SavedCard[] = [
  {
    id: "card-exemplo-1",
    brand: "Mastercard",
    label: "Mastercard Black",
    holderName: EXAMPLE_CUSTOMER,
    last4: "3546",
    expMonth: "05",
    expYear: "32",
    isDefault: true,
    addedAt: "2026-09-26T18:10:00-03:00",
  },
  {
    id: "card-exemplo-2",
    brand: "Visa",
    label: "Visa Platinum",
    holderName: EXAMPLE_CUSTOMER,
    last4: "8912",
    expMonth: "11",
    expYear: "29",
    isDefault: false,
    addedAt: "2026-10-14T14:22:00-03:00",
  },
];

const INITIAL_PREVIEW_ORDERS: OrderActivity[] = [
  {
    id: "act-exemplo-1",
    orderCode: "ORD-8421",
    eventName: "Pagodin no Container",
    eventSlug: "ev-4821",
    dateIso: "2026-11-28T21:08:00-03:00",
    amountCents: 12000,
    status: "paid",
    paymentLabel: "Cartão •••• 3546",
    itemsSummary: "2× Pista · 2º lote",
    cardId: "card-exemplo-1",
  },
  {
    id: "act-exemplo-2",
    orderCode: "ORD-7910",
    eventName: "Pagodin no Container",
    eventSlug: "ev-4821",
    dateIso: "2026-09-26T19:58:00-03:00",
    amountCents: 20000,
    status: "paid",
    paymentLabel: "Cartão •••• 3546",
    itemsSummary: "1× Camarote · Lote único",
    cardId: "card-exemplo-1",
  },
  {
    id: "act-exemplo-3",
    orderCode: "ORD-7405",
    eventName: "Noite Eletrônica no Teatro",
    eventSlug: "ev-4821",
    dateIso: "2026-09-26T14:30:00-03:00",
    amountCents: 8000,
    status: "paid",
    paymentLabel: "Cartão •••• 3546",
    itemsSummary: "1× Pista · 1º lote",
    cardId: "card-exemplo-1",
  },
  {
    id: "act-exemplo-4",
    orderCode: "ORD-7102",
    eventName: "Festival Horizonte",
    eventSlug: "ev-4821",
    dateIso: "2026-08-19T16:40:00-03:00",
    amountCents: 15000,
    status: "refunded",
    paymentLabel: "Cartão •••• 8912",
    itemsSummary: "1× Frontstage · Estorno concluído",
    cardId: "card-exemplo-2",
  },
  {
    id: "act-exemplo-5",
    orderCode: "ORD-6899",
    eventName: "Sunset da Orla",
    eventSlug: "ev-4821",
    dateIso: "2026-08-05T11:15:00-03:00",
    amountCents: 9500,
    status: "paid",
    paymentLabel: "Pix",
    itemsSummary: "1× Pista · 1º lote",
  },
];

function seedPreviewCards(): SavedCard[] {
  const existing = cardsCache.get("cards");
  if (existing) return existing;
  const copy = INITIAL_PREVIEW_CARDS.map((c) => ({ ...c }));
  cardsCache.set("cards", copy);
  return copy;
}

function seedPreviewOrders(): OrderActivity[] {
  const existing = ordersCache.get("orders");
  if (existing) return existing;
  const copy = INITIAL_PREVIEW_ORDERS.map((o) => ({ ...o }));
  ordersCache.set("orders", copy);
  return copy;
}

export function getCachedSavedCards(): BillingCollection<SavedCard> | undefined {
  if (!isAccountPreview) return { items: [], available: false, isExample: false };
  const items = cardsCache.get("cards");
  if (!items) return undefined;
  return { items, available: true, isExample: true };
}

export function getCachedOrderActivities(): BillingCollection<OrderActivity> | undefined {
  if (!isAccountPreview) return { items: [], available: false, isExample: false };
  const items = ordersCache.get("orders");
  if (!items) return undefined;
  return { items, available: true, isExample: true };
}

export async function listSavedCards(): Promise<BillingCollection<SavedCard>> {
  if (!isAccountPreview) {
    return { items: [], available: false, isExample: false };
  }
  return { items: seedPreviewCards(), available: true, isExample: true };
}

export async function listOrderActivities(): Promise<BillingCollection<OrderActivity>> {
  if (!isAccountPreview) {
    return { items: [], available: false, isExample: false };
  }
  return { items: seedPreviewOrders(), available: true, isExample: true };
}

export function addPreviewCard(input: {
  number: string;
  holderName: string;
  expiry: string;
  makeDefault: boolean;
}): SavedCard[] {
  const digits = onlyDigits(input.number);
  const last4 = digits.slice(-4);
  const parsed = parseCardExpiry(input.expiry);
  const brand = cardBrand(digits) ?? "Cartão";
  const current = seedPreviewCards();
  const isDefault = input.makeDefault || current.length === 0;
  const created: SavedCard = {
    id: `card-exemplo-${Date.now().toString(36)}`,
    brand,
    label: `${brand} Crédito`,
    holderName: input.holderName.trim(),
    last4,
    expMonth: parsed?.expMonth ?? "01",
    expYear: parsed?.expYear ?? "30",
    isDefault,
    addedAt: new Date().toISOString(),
  };
  const next = [
    created,
    ...current.map((c) => (isDefault ? { ...c, isDefault: false } : c)),
  ];
  cardsCache.set("cards", next);
  return next;
}

export function setDefaultPreviewCard(cardId: string): SavedCard[] {
  const next = setDefaultCardInList(seedPreviewCards(), cardId);
  cardsCache.set("cards", next);
  return next;
}

export function removePreviewCard(cardId: string): SavedCard[] {
  const next = removeCardFromList(seedPreviewCards(), cardId);
  cardsCache.set("cards", next);
  return next;
}
