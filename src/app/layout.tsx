import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Plus_Jakarta_Sans,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const displayFont = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "AturKata Katalog — Barang, Produk Digital & Jasa Freelancer",
  description:
    "Katalog produk digital, barang fisik, dan jasa kreatif freelancer dengan checkout voucher bertarget, pembayaran manual atau Duitku, unggah bukti bayar, dan konfirmasi WhatsApp.",
  openGraph: {
    title: "AturKata Katalog — Barang, Produk Digital & Jasa Freelancer",
    description:
      "Pesan produk digital, perlengkapan studio, dan layanan jasa freelancer secara langsung dengan invoice instan dan verifikasi transparan.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <body className="min-h-screen bg-[#fafaf8] text-[#18181b] antialiased selection:bg-[#14532d]/15 selection:text-[#14532d]">
        {children}
      </body>
    </html>
  );
}
