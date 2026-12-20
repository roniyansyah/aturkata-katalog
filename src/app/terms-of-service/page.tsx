import type { Metadata } from "next";
import { TermsOfServiceContent } from "@/components/legal/TermsOfServiceContent";

export const metadata: Metadata = {
  title: "Terms of Service — Katalog Aturkata",
  description:
    "Syarat dan Ketentuan penggunaan Katalog Aturkata, mencakup pemesanan, pembayaran, pengiriman, pembatalan, dan pengembalian dana.",
  openGraph: {
    title: "Terms of Service — Katalog Aturkata",
    description:
      "Ketentuan resmi layanan, pembayaran, dan kebijakan refund Katalog Aturkata.",
    type: "website",
  },
};

export default function TermsOfServicePage() {
  return <TermsOfServiceContent />;
}
