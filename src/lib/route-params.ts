import { resolveEventContext, type EventContextSummary } from "./auth-api";
import type { FlowQueryParams } from "./auth-flow";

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

  return {
    query,
    eventContext: resolveEventContext(
      params.event,
      params.tickets,
      params.total,
    ),
  };
}
