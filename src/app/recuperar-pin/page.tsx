import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/AuthShell";
import styles from "@/components/AuthShell.module.css";
import { RecoverPinStep } from "@/components/steps/RecoverPinStep";
import { buildFlowHref } from "@/lib/auth-flow";
import { isAuthLive } from "@/lib/customer-auth";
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
  if (isAuthLive) {
    // The API has no PIN recovery route yet.
    return (
      <AuthShell eventContext={eventContext} query={query} backHref={buildFlowHref("/entrar", query)}>
        <h1 className={styles.heading}>Recuperar PIN</h1>
        <p className={styles.subtitle}>
          A recuperação de PIN ainda não está disponível. Fale com o suporte do
          evento para recuperar seu acesso.
        </p>
        <Link href={buildFlowHref("/entrar", query)} className={styles.primaryBtn}>
          Voltar para o login
        </Link>
      </AuthShell>
    );
  }
  return <RecoverPinStep eventContext={eventContext} query={query} />;
}
