import type { Metadata } from "next";
import { SignupPinStep } from "@/components/steps/SignupPinStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Criar PIN — Ingresso Livre",
};

export default async function CadastroPinPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <SignupPinStep eventContext={eventContext} query={query} />;
}
