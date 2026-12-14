import type { Metadata } from "next";
import { EntryStep } from "@/components/steps/EntryStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Entrar — Ingresso Livre",
};

export default async function EntrarPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <EntryStep eventContext={eventContext} query={query} />;
}
