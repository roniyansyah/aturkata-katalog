import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Katalog Aturkata - Freelancer",
  description:
    "Katalog produk digital, barang fisik, dan jasa kreatif freelancer dengan checkout voucher bertarget, pembayaran manual atau Duitku, unggah bukti bayar, dan konfirmasi WhatsApp.",
  openGraph: {
    title: "Katalog Aturkata - Freelancer",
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
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#fafaf8] text-[#18181b] antialiased selection:bg-[#14532d]/15 selection:text-[#14532d]">
        {children}
      </body>
    </html>
  );
}
