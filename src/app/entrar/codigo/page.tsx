import type { Metadata } from "next";
import { SignupVerifyStep } from "@/components/steps/SignupVerifyStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Confirmar acesso — Ingresso Livre",
};

export default async function EntrarCodigoPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <SignupVerifyStep eventContext={eventContext} query={query} purpose="device" />;
}
