import type { Metadata } from "next";
import { OrdersView } from "@/components/account/OrdersView";

export const metadata: Metadata = {
  title: "Pedidos e atividades — Ingresso Livre",
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return <OrdersView />;
}
