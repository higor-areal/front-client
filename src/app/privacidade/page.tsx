import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = {
  title: "Política de privacidade — Ingresso Livre",
};

export default function PrivacidadePage() {
  return (
    <LegalPage
      title="Política de privacidade"
      intro="Como a Ingresso Livre trata seus dados pessoais, como nome, CPF e WhatsApp, e como exercer seus direitos pela LGPD."
      other={{ href: "/termos", label: "Termos de uso" }}
    />
  );
}
