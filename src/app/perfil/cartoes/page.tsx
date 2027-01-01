import type { Metadata } from "next";
import { CardsView } from "@/components/account/CardsView";

export const metadata: Metadata = {
  title: "Cartões — Ingresso Livre",
  robots: { index: false, follow: false },
};

export default function CardsPage() {
  return <CardsView />;
}
