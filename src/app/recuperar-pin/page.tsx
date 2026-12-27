import type { Metadata } from "next";
import { RecoverPinStep } from "@/components/steps/RecoverPinStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Recuperar PIN — Ingresso Livre",
};

export default async function RecuperarPinPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <RecoverPinStep eventContext={eventContext} query={query} />;
}
