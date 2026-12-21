import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchSupabaseItemBySlug } from "@/lib/supabase/items";
import { ProductDetailClient } from "@/components/catalog/ProductDetailClient";

export const dynamic = "force-dynamic";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

function getBaseUrl() {
  return (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://katalog.aturkata.my.id"
  );
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { item, settings } = await fetchSupabaseItemBySlug(slug);
  if (!item) {
    return {
      title: "Produk tidak ditemukan",
      description: "Item yang Anda cari tidak tersedia atau telah dinonaktifkan.",
    };
  }

  const baseUrl = getBaseUrl();
  const canonical = `${baseUrl}/produk/${encodeURIComponent(item.slug)}`;
  const description = (
    item.summary ||
    item.description ||
    `Pesan ${item.name} langsung di ${settings.store_name}.`
  ).slice(0, 160);
  const ogImages = item.image_url
    ? [{ url: item.image_url, alt: item.name }]
    : [{ url: "/images/hero-studio.webp", alt: item.name }];

  return {
    title: item.name,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${item.name} – ${settings.store_name}`,
      description,
      url: canonical,
      type: "website",
      siteName: settings.store_name,
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: `${item.name} – ${settings.store_name}`,
      description,
      images: ogImages.map((img) => img.url),
    },
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const { item, settings } = await fetchSupabaseItemBySlug(slug);

  if (!item) {
    notFound();
  }

  const baseUrl = getBaseUrl();
  const productUrl = `${baseUrl}/produk/${encodeURIComponent(item.slug)}`;
  const availability =
    item.item_type === "service" || !item.track_stock || (item.stock ?? 0) > 0
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": item.item_type === "service" ? "Service" : "Product",
    name: item.name,
    description: item.description || item.summary,
    category: item.category,
    url: productUrl,
    ...(item.image_url ? { image: item.image_url } : {}),
    offers: {
      "@type": "Offer",
      price: item.sale_price,
      priceCurrency: "IDR",
      availability,
      url: productUrl,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <ProductDetailClient item={item} settings={settings} />
    </>
  );
}
