import type { Metadata } from "next";
import { LoginPinStep } from "@/components/steps/LoginPinStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Digite seu PIN — Ingresso Livre",
};

export default async function EntrarPinPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <LoginPinStep eventContext={eventContext} query={query} />;
}
