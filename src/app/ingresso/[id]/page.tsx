import type { Metadata } from "next";
import { TicketView } from "@/components/account/TicketView";

export const metadata: Metadata = {
  title: "Ingresso — Ingresso Livre",
  robots: { index: false, follow: false },
};

export default async function IngressoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TicketView ticketId={decodeURIComponent(id)} />;
}
