import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PurchaseSuccess } from "@/components/checkout/PurchaseSuccess";

/*
 * Dev-only preview of the "compra aprovada" screen, so it can be reviewed
 * without a working backend. Returns 404 in production builds.
 * Use ?n=1 for the singular copy (default: 2 tickets).
 */

export const metadata: Metadata = {
  title: "Prévia — Compra aprovada",
  robots: { index: false, follow: false },
};

export default async function PreviewSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ n?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const n = Number((await searchParams).n);
  const ticketCount = Number.isInteger(n) && n > 0 && n <= 20 ? n : 2;
  return <PurchaseSuccess ticketCount={ticketCount} />;
}
