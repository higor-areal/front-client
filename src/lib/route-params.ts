import { resolveEventContext, type EventContextSummary } from "./auth-api";
import type { FlowQueryParams } from "./auth-flow";
import { formatEventSchedule, getEvent, isValidEventSlug } from "./event-api";

export type AuthSearchParams = Promise<{
  event?: string;
  tickets?: string;
  total?: string;
  redirect?: string;
}>;

export async function parseAuthRouteParams(searchParams: AuthSearchParams): Promise<{
  query: FlowQueryParams;
  eventContext: EventContextSummary | null;
}> {
  const params = await searchParams;
  const query: FlowQueryParams = {
    event: params.event,
    tickets: params.tickets,
    total: params.total,
    redirect: params.redirect,
  };

  let eventContext = resolveEventContext(
    params.event,
    params.tickets,
    params.total,
  );

  if (eventContext && !eventContext.isExample && isValidEventSlug(eventContext.ref)) {
    const liveEvent = await getEvent(eventContext.ref).catch(() => null);
    if (liveEvent) {
      eventContext = {
        ...eventContext,
        name: liveEvent.name,
        dateLabel: formatEventSchedule(liveEvent.startsAt, liveEvent.endsAt).short,
        venue: liveEvent.venue.name,
        coverUrl: liveEvent.coverMobileUrl ?? liveEvent.coverUrl,
        isExample: liveEvent.isExample,
      };
    }
  }

  return {
    query,
    eventContext,
  };
}
