import type { Metadata } from "next";
import { CheckoutFlow } from "@/components/checkout/CheckoutFlow";
import {
  formatEventSchedule,
  getEvent,
  getTicketCatalog,
  isValidEventSlug,
  type TicketBatch,
} from "@/lib/event-api";
import { parseItemsParam } from "@/lib/checkout-api";

export const metadata: Metadata = {
  title: "Pagamento — Ingresso Livre",
  robots: { index: false, follow: false },
};

type CheckoutSearchParams = Promise<{
  event?: string | string[];
  itens?: string | string[];
}>;

const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: CheckoutSearchParams;
}) {
  const params = await searchParams;
  const slug = first(params.event)?.trim() ?? "";
  const wanted = parseItemsParam(first(params.itens));

  if (!slug || !isValidEventSlug(slug)) {
    return <CheckoutFlow state={{ kind: "no-event" }} />;
  }

  const event = await getEvent(slug).catch(() => null);
  if (!event) {
    return <CheckoutFlow state={{ kind: "no-event" }} />;
  }

  let batches: TicketBatch[] = [];
  let catalogError: string | null = null;
  try {
    batches = (await getTicketCatalog(slug)).batches;
  } catch (err) {
    catalogError =
      err instanceof Error
        ? err.message
        : "Não foi possível carregar os ingressos agora.";
  }

  return (
    <CheckoutFlow
      state={{
        kind: "ready",
        event: {
          slug: event.slug,
          name: event.name,
          coverUrl: event.coverUrl ?? "/event-cover-placeholder.jpg",
          schedule: formatEventSchedule(event.startsAt, event.endsAt).short,
          venue: [event.venue.name, event.venue.city].filter(Boolean).join(" · "),
          isExample: event.isExample,
        },
        batches,
        wanted,
        catalogError,
      }}
    />
  );
}
