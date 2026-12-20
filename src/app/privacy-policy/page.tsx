import type { Metadata } from "next";
import { PrivacyPolicyContent } from "@/components/legal/PrivacyPolicyContent";

export const metadata: Metadata = {
  title: "Privacy Policy — Katalog Aturkata",
  description:
    "Kebijakan Privasi Katalog Aturkata terkait pengumpulan, penggunaan, keamanan, dan penghapusan data pengguna termasuk login Google OAuth dan pembayaran.",
  openGraph: {
    title: "Privacy Policy — Katalog Aturkata",
    description:
      "Penjelasan lengkap perlindungan data pribadi pengguna pada Katalog Aturkata.",
    type: "website",
  },
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyContent />;
}
