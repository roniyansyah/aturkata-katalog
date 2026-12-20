import type { Metadata } from "next";
import { ContactContent } from "@/components/legal/ContactContent";

export const metadata: Metadata = {
  title: "Contact — Katalog Aturkata",
  description:
    "Hubungi tim Katalog Aturkata untuk dukungan pelanggan, konfirmasi pembayaran, pertanyaan layanan, dan permintaan terkait data pribadi.",
  openGraph: {
    title: "Contact — Katalog Aturkata",
    description:
      "Saluran kontak resmi WhatsApp, email, dan identitas operasional Katalog Aturkata.",
    type: "website",
  },
};

export default function ContactPage() {
  return <ContactContent />;
}
