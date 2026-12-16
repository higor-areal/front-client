/**
 * Event + ticket-batch data layer.
 *
 * Two separate endpoints (contract still open with the backend):
 *   GET {API}/events/:slug          → EventDetails
 *   GET {API}/events/:slug/tickets  → TicketCatalog
 *
 * Without NEXT_PUBLIC_API_BASE_URL the slugs `ev-4821` / `demo` resolve to a
 * clearly labelled example event so the page can be reviewed end to end.
 */

export const EVENT_TIMEZONE = "America/Sao_Paulo";

export interface EventProducer {
  id: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  instagramUrl?: string;
  rating?: number;
  ratingCount?: number;
  eventsCount?: number;
  followersCount?: number;
}

export interface EventVenue {
  name: string;
  addressLine: string;
  district?: string;
  city: string;
  state?: string;
  mapImageUrl?: string;
  mapImageAttribution?: string;
  mapsUrl?: string;
}

export interface EventLineupItem {
  name: string;
  imageUrl?: string;
  role?: string;
  startsAt?: string;
}

export interface EventDetails {
  slug: string;
  name: string;
  coverUrl?: string;
  coverAlt?: string;
  startsAt: string;
  endsAt?: string;
  organizerName: string;
  description: string;
  ageRating?: string;
  /** Lowest available ticket price, shown as "a partir de". */
  priceFromCents?: number;
  /** Whether priceFromCents already includes service fees. */
  feesIncluded?: boolean;
  lineup?: EventLineupItem[];
  producer: EventProducer;
  venue: EventVenue;
  isExample: boolean;
}

export type TicketBatchStatus = "available" | "sold_out" | "upcoming" | "closed";

export const WRISTBAND_COLORS = [
  "azul",
  "rosa",
  "amarelo",
  "verde",
  "roxo",
  "laranja",
  "vermelho",
  "preto",
] as const;
export type WristbandColor = (typeof WRISTBAND_COLORS)[number];

export interface TicketBatch {
  id: string;
  /** Section in the ticket sheet, e.g. "Promoções" (default "Ingressos"). */
  category?: string;
  ticketName: string;
  batchLabel: string;
  /** Short line under the name, e.g. "Abertura do portão às 22h". */
  subtitle?: string;
  description?: string;
  perks?: string[];
  color?: WristbandColor;
  priceCents: number;
  feeCents: number;
  status: TicketBatchStatus;
  maxPerOrder: number;
  salesStartAt?: string;
}

export interface TicketCatalog {
  currency: "BRL";
  batches: TicketBatch[];
}

export class TicketCatalogError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
  /\/+$/,
  "",
);

const DEMO_SLUGS = new Set(["ev-4821", "demo"]);

export function isValidEventSlug(slug: string): boolean {
  return /^[a-zA-Z0-9_-]{1,64}$/.test(slug);
}

/* ------------------------------------------------------------------ */
/* Example event (preview mode only)                                   */
/* ------------------------------------------------------------------ */

/** Next Saturday at least three weeks out, 22h in São Paulo (UTC−3). */
function demoStartDate(now = new Date()): Date {
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 21),
  );
  const daysToSaturday = (6 - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + daysToSaturday);
  // 22:00 at UTC−3 is 01:00 UTC on the following day.
  d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(1, 0, 0, 0);
  return d;
}

function buildDemoEvent(slug: string): EventDetails {
  const start = demoStartDate();
  const end = new Date(start.getTime() + 7 * 60 * 60 * 1000);
  return {
    slug,
    name: "Festival Horizonte — Edição Noturna",
    coverUrl: "/event-cover-placeholder.jpg",
    coverAlt: "Banda no palco de um galpão iluminado em âmbar, com o público em primeiro plano",
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    organizerName: "Coletivo Horizonte",
    description:
      "Uma noite inteira de música eletrônica ao vivo com dois palcos integrados, projeções e sistema de som de alta definição no coração da Barra Funda.\n\nA casa abre às 22h. Recomendamos chegar cedo: a entrada é feita pelo QR Code do ingresso no celular, com documento com foto.",
    ageRating: "18+",
    priceFromCents: 4400,
    feesIncluded: true,
    producer: {
      id: "prod-horizonte",
      name: "Coletivo Horizonte",
      handle: "coletivohorizonte",
      instagramUrl: "https://www.instagram.com/",
      rating: 4.9,
      ratingCount: 312,
      eventsCount: 14,
      followersCount: 12400,
    },
    venue: {
      name: "Galpão Central",
      addressLine: "Av. Marquês de São Vicente, 1200",
      district: "Barra Funda",
      city: "São Paulo",
      state: "SP",
      mapImageUrl: "/demo/evento-exemplo-mapa.jpg",
      mapImageAttribution: "© colaboradores do OpenStreetMap",
      mapsUrl:
        "https://www.google.com/maps/search/?api=1&query=Av.+Marqu%C3%AAs+de+S%C3%A3o+Vicente%2C+1200%2C+S%C3%A3o+Paulo",
    },
    isExample: true,
  };
}

function buildDemoCatalog(start: Date): TicketCatalog {
  const nextBatchOpens = new Date(start.getTime() - 10 * 24 * 60 * 60 * 1000);
  return {
    currency: "BRL",
    batches: [
      {
        id: "antecipado",
        category: "Promoções",
        ticketName: "Lote Antecipado",
        batchLabel: "Lote único",
        subtitle: "Abertura do portão às 22h",
        priceCents: 5000,
        feeCents: 500,
        status: "sold_out",
        maxPerOrder: 4,
        color: "rosa",
      },
      {
        id: "pista-2",
        ticketName: "Pista",
        batchLabel: "2º lote",
        subtitle: "Abertura do portão às 22h",
        priceCents: 8000,
        feeCents: 800,
        status: "available",
        maxPerOrder: 6,
        color: "azul",
      },
      {
        id: "meia-2",
        ticketName: "Pista · Meia-entrada",
        batchLabel: "2º lote",
        subtitle: "Abertura do portão às 22h",
        description: "Apresente documento que comprove o direito na entrada.",
        priceCents: 4000,
        feeCents: 400,
        status: "available",
        maxPerOrder: 2,
        color: "verde",
      },
      {
        id: "pista-3",
        ticketName: "Pista",
        batchLabel: "3º lote",
        subtitle: "Abertura do portão às 22h",
        priceCents: 10000,
        feeCents: 1000,
        status: "upcoming",
        maxPerOrder: 6,
        salesStartAt: nextBatchOpens.toISOString(),
        color: "azul",
      },
      {
        id: "camarote-1",
        ticketName: "Camarote",
        batchLabel: "Lote único",
        subtitle: "Acesso a partir das 23h",
        perks: [
          "Área elevada com vista para os dois palcos",
          "Bar exclusivo",
          "Banheiros privativos",
        ],
        priceCents: 18000,
        feeCents: 1800,
        status: "available",
        maxPerOrder: 4,
        color: "amarelo",
      },
    ],
  };
}

/** Lightweight summary used by the auth flow's event strip. */
export function getDemoEventSummary(slug: string) {
  if (!DEMO_SLUGS.has(slug.toLowerCase())) return null;
  const event = buildDemoEvent(slug);
  return {
    name: event.name,
    venue: event.venue.name,
    shortDateLabel: formatEventSchedule(event.startsAt, event.endsAt).short,
    coverUrl: event.coverUrl,
  };
}

/* ------------------------------------------------------------------ */
/* Fetchers                                                            */
/* ------------------------------------------------------------------ */

export async function getEvent(slug: string): Promise<EventDetails | null> {
  if (!isValidEventSlug(slug)) return null;

  if (!API_BASE_URL) {
    return DEMO_SLUGS.has(slug.toLowerCase()) ? buildDemoEvent(slug) : null;
  }

  const response = await fetch(
    `${API_BASE_URL}/events/${encodeURIComponent(slug)}`,
    { next: { revalidate: 60 } },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Falha ao carregar o evento (${response.status}).`);
  }
  const data = (await response.json()) as EventDetails;
  return { ...data, isExample: Boolean(data.isExample) };
}

const TICKET_ERROR_COPY: Record<string, string> = {
  ticket_batch_unavailable:
    "Os lotes deste evento não estão disponíveis agora. Tente novamente em alguns minutos.",
  event_not_found: "Não encontramos este evento. Confira o link recebido.",
  sales_closed: "As vendas deste evento foram encerradas.",
};

export async function getTicketCatalog(slug: string): Promise<TicketCatalog> {
  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    if (!DEMO_SLUGS.has(slug.toLowerCase())) {
      throw new TicketCatalogError(TICKET_ERROR_COPY.event_not_found);
    }
    return buildDemoCatalog(new Date(buildDemoEvent(slug).startsAt));
  }

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/events/${encodeURIComponent(slug)}/tickets`,
      { credentials: "include", cache: "no-store" },
    );
  } catch {
    throw new TicketCatalogError(
      "Sem conexão com o servidor. Verifique sua internet e tente novamente.",
    );
  }

  if (!response.ok) {
    let code: string | undefined;
    let message: string | undefined;
    try {
      const data = (await response.json()) as { code?: string; message?: string };
      code = data.code;
      message = data.message;
    } catch {
      // Non-JSON error body
    }
    throw new TicketCatalogError(
      (code && TICKET_ERROR_COPY[code]) ||
        message ||
        "Não foi possível carregar os ingressos agora. Tente novamente.",
      code,
    );
  }

  const data = (await response.json()) as TicketCatalog;
  return { currency: "BRL", batches: Array.isArray(data.batches) ? data.batches : [] };
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

function zonedParts(iso: string) {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: EVENT_TIMEZONE,
    weekday: "long",
    year: "numeric",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    weekday: get("weekday"),
    year: get("year"),
    day: get("day"),
    month: get("month"),
    hour: get("hour"),
    minute: get("minute"),
  };
}

function timeLabel(hour: string, minute: string): string {
  return minute === "00" ? `${hour}h` : `${hour}h${minute}`;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatEventSchedule(startsAt: string, endsAt?: string) {
  const s = zonedParts(startsAt);
  const weekdayShort = capitalize(s.weekday.replace("-feira", "").slice(0, 3));
  const monthShort = s.month.slice(0, 3);
  const startTime = timeLabel(s.hour, s.minute);
  const endTime = endsAt
    ? (() => {
        const e = zonedParts(endsAt);
        return timeLabel(e.hour, e.minute);
      })()
    : undefined;

  return {
    /** "Sábado, 9 de janeiro" */
    day: `${capitalize(s.weekday)}, ${s.day} de ${s.month}`,
    /** "Sábado, 9 de janeiro de 2027" */
    dayWithYear: `${capitalize(s.weekday)}, ${s.day} de ${s.month} de ${s.year}`,
    /** "22h às 05h" */
    time: endTime ? `${startTime} às ${endTime}` : startTime,
    /** "Sáb, 9 jan · 22h" */
    short: `${weekdayShort}, ${s.day} ${monthShort} · ${startTime}`,
  };
}

export function formatDateShort(iso: string): string {
  const s = zonedParts(iso);
  return `${s.day} ${s.month.slice(0, 3)}`;
}

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/** "R$ 44" for whole amounts, "R$ 44,50" otherwise. */
export function formatBRLShort(cents: number): string {
  return cents % 100 === 0
    ? new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
      }).format(cents / 100)
    : brl.format(cents / 100);
}

export function formatCompactCount(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatRating(value: number): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** "22h" / "22h30" in the event's timezone. */
export function formatTime(iso: string): string {
  const s = zonedParts(iso);
  return timeLabel(s.hour, s.minute);
}
