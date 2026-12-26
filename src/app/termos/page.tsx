import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = {
  title: "Termos de uso — Ingresso Livre",
};

export default function TermosPage() {
  return (
    <LegalPage
      title="Termos de uso"
      intro="As regras para usar a Ingresso Livre: conta, compra de ingressos, pagamento e entrada nos eventos."
      other={{ href: "/privacidade", label: "Política de privacidade" }}
    />
  );
}
