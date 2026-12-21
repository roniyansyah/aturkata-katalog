import type { Metadata } from "next";
import "./globals.css";

const siteUrl =
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://katalog.aturkata.my.id";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Katalog Aturkata – Produk Digital & Jasa Kreatif",
    template: "%s | Katalog Aturkata",
  },
  description:
    "Pesan produk digital, barang studio, dan jasa kreatif freelancer langsung dengan invoice instan, voucher bertarget, dan konfirmasi WhatsApp.",
  openGraph: {
    title: "Katalog Aturkata – Produk Digital & Jasa Kreatif",
    description:
      "Pesan produk digital, perlengkapan studio, dan layanan jasa freelancer secara langsung dengan invoice instan dan verifikasi transparan.",
    type: "website",
    siteName: "Katalog Aturkata",
    locale: "id_ID",
    images: [{ url: "/images/hero-studio.webp", alt: "Katalog Aturkata" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Katalog Aturkata – Produk Digital & Jasa Kreatif",
    description:
      "Pesan produk digital, barang studio, dan jasa kreatif freelancer langsung dengan invoice instan dan konfirmasi WhatsApp.",
    images: ["/images/hero-studio.webp"],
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
