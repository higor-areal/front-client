import { redirect } from "next/navigation";
import { buildFlowHref } from "@/lib/auth-flow";
import {
  parseAuthRouteParams,
  type AuthSearchParams,
} from "@/lib/route-params";

export default async function LegacyLoginRedirectPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const { query } = await parseAuthRouteParams(searchParams);
  redirect(buildFlowHref("/entrar", query));
}
