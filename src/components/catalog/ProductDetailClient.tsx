"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  PackageCheck,
  Plus,
  Share2,
} from "lucide-react";
import type {
  CartEntry,
  CatalogItem,
  StoreSettings,
  UserSession,
} from "@/types/catalog";
import { formatRupiah, getDiscountPercent } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";
import { CheckoutDrawer } from "@/components/checkout/CheckoutDrawer";
import { ItemMedia } from "@/components/catalog/ItemMedia";

const CART_STORAGE_KEY = "aturkata_cart_v1";

interface ProductDetailClientProps {
  item: CatalogItem;
  settings: StoreSettings;
}

export function ProductDetailClient({
  item,
  settings,
}: ProductDetailClientProps) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) setCart(JSON.parse(saved) as CartEntry[]);
    } catch {
      // ignore storage errors
    }

    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  const discountPct = getDiscountPercent(item.base_price, item.sale_price);
  const outOfStock = item.track_stock && (item.stock ?? 0) <= 0;
  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);

  function handleAddToCart(openDrawerAfter = false) {
    if (outOfStock) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        const max = item.track_stock ? item.stock ?? 0 : 99;
        return prev.map((c) =>
          c.item.id === item.id
            ? { ...c, item, qty: Math.min(max, c.qty + 1) }
            : c
        );
      }
      return [...prev, { item, qty: 1 }];
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
    if (openDrawerAfter) setCartOpen(true);
  }

  function handleUpdateQty(itemId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((entry) => {
          if (entry.item.id !== itemId) return entry;
          const max = entry.item.track_stock ? entry.item.stock ?? 0 : 99;
          const next = Math.min(max, entry.qty + delta);
          return next <= 0 ? null : { ...entry, qty: next };
        })
        .filter((v): v is CartEntry => v !== null)
    );
  }

  function handleRemoveFromCart(itemId: string) {
    setCart((prev) => prev.filter((c) => c.item.id !== itemId));
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleShare() {
    const shareUrl = window.location.href;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: item.name,
          text: `${item.name} — ${formatRupiah(item.sale_price)}`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported — fall back to copy
      }
    }
    await handleCopyLink();
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings.store_name || "Katalog Aturkata"}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        onOpenAuth={(mode = "login") => {
          setAuthMode(mode);
          setAuthOpen(true);
        }}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <div className="mb-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525b] hover:text-[#18181b]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Katalog</span>
          </Link>
        </div>

        <article className="grid gap-8 rounded-xl border border-[#e4e2dc] bg-white p-5 sm:p-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <ItemMedia
              item={item}
              className="overflow-hidden rounded-lg border border-[#e4e2dc]"
            />
          </div>

          <div className="flex flex-col justify-between space-y-6 lg:col-span-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525b]">
                <span className="font-semibold text-[#18181b]">
                  {item.item_type === "goods" ? "Barang" : "Jasa"}
                </span>
                <span aria-hidden="true">·</span>
                <span>{item.category}</span>
                {discountPct > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-[#14532d]">
                      Hemat {discountPct}%
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display text-2xl font-bold leading-tight tracking-tight text-[#18181b] sm:text-3xl">
                {item.name}
              </h1>

              <div className="flex items-baseline gap-3">
                <span className="font-display text-2xl font-bold text-[#18181b] tabular-nums sm:text-3xl">
                  {formatRupiah(item.sale_price)}
                </span>
                {item.base_price > item.sale_price && (
                  <span className="text-sm text-[#71717a] line-through tabular-nums">
                    {formatRupiah(item.base_price)}
                  </span>
                )}
              </div>

              <div className="space-y-2 border-y border-[#e4e2dc] py-3 text-xs text-[#52525b]">
                {item.item_type === "service" ? (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-[#14532d]" />
                    <span>
                      Estimasi pengerjaan:{" "}
                      <strong className="font-semibold text-[#18181b]">
                        {item.estimated_duration || "3–5 hari kerja"}
                      </strong>
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <PackageCheck className="h-4 w-4 text-[#14532d]" />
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

              <div className="space-y-2">
                {item.summary && (
                  <p className="text-sm font-medium leading-relaxed text-[#18181b]">
                    {item.summary}
                  </p>
                )}
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#52525b]">
                  {item.description || item.summary}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAddToCart(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-[#14532d] bg-white px-4 py-2.5 text-sm font-semibold text-[#14532d] hover:bg-[#14532d]/5 disabled:cursor-not-allowed disabled:border-[#d4d2cb] disabled:text-[#71717a] transition-colors cursor-pointer"
                >
                  {added ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Ditambahkan</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>
                        {outOfStock ? "Stok Habis" : "Tambah Keranjang"}
                      </span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAddToCart(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-[#d4d2cb] disabled:text-[#71717a] transition-colors cursor-pointer"
                >
                  <span>{outOfStock ? "Habis" : "Pesan Sekarang"}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#e4e2dc] bg-[#fafaf8] px-3 py-1.5 text-xs font-medium text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Bagikan</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#e4e2dc] bg-[#fafaf8] px-3 py-1.5 text-xs font-medium text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#14532d]" />
                      <span className="text-[#14532d]">Tautan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin Tautan</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </article>
      </main>

      <SiteFooter storeName={settings.store_name || "Katalog Aturkata"} />

      <FloatingWhatsApp
        phoneNumber={settings.wa_primary_number}
        storeName={settings.store_name || "Katalog Aturkata"}
      />

      <CheckoutDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={() => setCart([])}
        settings={settings}
        user={user}
        onOpenAuth={() => {
          setAuthMode("login");
          setAuthOpen(true);
        }}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => setUser(u)}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
        onLogout={handleLogout}
      />
    </div>
  );
}
