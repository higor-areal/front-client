import type { Metadata } from "next";
import { AccountView } from "@/components/account/AccountView";

export const metadata: Metadata = {
  title: "Meus ingressos — Ingresso Livre",
  robots: { index: false, follow: false },
};

export default function PerfilPage() {
  return <AccountView />;
}
