"use client";

import { useState } from "react";
import { Layers, PenTool, BookOpen, Package } from "lucide-react";
import type { CatalogItem } from "@/types/catalog";

interface ItemMediaProps {
  item: CatalogItem;
  className?: string;
}

export function ItemMedia({ item, className = "" }: ItemMediaProps) {
  const [imgError, setImgError] = useState(false);

  if (item.image_url && !imgError) {
    return (
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden bg-[#f3f2ee] ${className}`}
      >
        <img
          src={item.image_url}
          alt={item.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const Icon =
    item.item_type === "service"
      ? item.category.toLowerCase().includes("desain")
        ? PenTool
        : Layers
      : item.category.toLowerCase().includes("e-book")
      ? BookOpen
      : Package;

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col justify-between overflow-hidden bg-gradient-to-br from-[#f3f2ee] via-[#eceae3] to-[#e4e1d8] p-5 text-[#18181b] ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525b]">
          {item.category}
        </span>
        <Icon className="h-4 w-4 text-[#14532d]" aria-hidden="true" />
      </div>

      <div className="my-auto py-3">
        <p className="font-display text-lg font-semibold leading-snug text-[#18181b] line-clamp-3">
          {item.name}
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-[#d8d5cc] pt-2.5 text-[11px] text-[#52525b]">
        <span>{item.item_type === "goods" ? "Produk" : "Layanan Jasa"}</span>
        <span className="font-mono">AturKata</span>
      </div>
    </div>
  );
}
