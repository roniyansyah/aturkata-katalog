"use client";

import Link from "next/link";
import { X, Clock, PackageCheck, Plus, ExternalLink } from "lucide-react";
import type { CatalogItem } from "@/types/catalog";
import { formatRupiah, getDiscountPercent } from "@/lib/format";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { ItemMedia } from "./ItemMedia";

interface ItemDetailModalProps {
  item: CatalogItem | null;
  onClose: () => void;
  onAddToCart: (item: CatalogItem) => void;
}

export function ItemDetailModal({
  item,
  onClose,
  onAddToCart,
}: ItemDetailModalProps) {
  useOverlayDismiss(Boolean(item), onClose);

  if (!item) return null;

  const discountPct = getDiscountPercent(item.base_price, item.sale_price);
  const outOfStock = item.track_stock && (item.stock ?? 0) <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#e4e2dc] bg-[#fafaf8] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e4e2dc] px-6 py-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#52525b]">
            <span>{item.item_type === "goods" ? "Barang" : "Jasa"}</span>
            <span aria-hidden="true">·</span>
            <span>{item.category}</span>
            {discountPct > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#14532d]">
                  Hemat {discountPct}%
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail item"
            className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 p-6 md:grid-cols-2">
          <ItemMedia item={item} className="rounded-md border border-[#e4e2dc]" />

          <div className="flex flex-col justify-between space-y-5">
            <div>
              <h2
                id="detail-modal-title"
                className="font-display text-xl font-bold leading-snug text-[#18181b]"
              >
                {item.name}
              </h2>

              <div className="mt-3 flex items-baseline gap-2.5">
                <span className="font-display text-2xl font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(item.sale_price)}
                </span>
                {item.base_price > item.sale_price && (
                  <span className="text-sm text-[#71717a] line-through tabular-nums">
                    {formatRupiah(item.base_price)}
                  </span>
                )}
              </div>

              <div className="mt-4 space-y-2 border-y border-[#e4e2dc] py-3 text-xs text-[#52525b]">
                {item.item_type === "service" ? (
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#14532d]" />
                    <span>
                      Estimasi pengerjaan:{" "}
                      <strong className="font-semibold text-[#18181b]">
                        {item.estimated_duration || "3–5 hari kerja"}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-3.5 w-3.5 text-[#14532d]" />
                    <span>
                      Ketersediaan:{" "}
                      <strong className="font-semibold text-[#18181b] tabular-nums">
                        {item.track_stock
                          ? outOfStock
                            ? "Stok Habis"
                            : `Tersedia (${item.stock} unit)`
                          : "Tersedia"}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#3f3f46]">
                {item.description || item.summary}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(item);
                  onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-[#d4d2cb] disabled:text-[#71717a] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{outOfStock ? "Stok Habis" : "Tambah ke Keranjang"}</span>
              </button>

              <Link
                href={`/produk/${encodeURIComponent(item.slug)}`}
                onClick={onClose}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-4 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Buka Halaman Produk Lengkap</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
