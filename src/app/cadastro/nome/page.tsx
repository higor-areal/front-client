import type { Metadata } from "next";
import { SignupNameStep } from "@/components/steps/SignupNameStep";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export const metadata: Metadata = {
  title: "Seu nome — Ingresso Livre",
};

export default async function CadastroNomePage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query, eventContext } = await parseAuthRouteParams(searchParams);
  return <SignupNameStep eventContext={eventContext} query={query} />;
}
