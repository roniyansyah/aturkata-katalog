"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Check,
  Eye,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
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
import { ItemMedia } from "@/components/catalog/ItemMedia";
import { ItemDetailModal } from "@/components/catalog/ItemDetailModal";
import { CheckoutDrawer } from "@/components/checkout/CheckoutDrawer";
import { LoadingSpinner } from "@/components/ui/LoadingState";

const CART_STORAGE_KEY = "aturkata_cart_v1";

type SortOption = "newest" | "price_asc" | "price_desc" | "discount_desc";

function buildPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "..."> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export function CatalogView() {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "goods" | "service">(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [currentPage, setCurrentPage] = useState(1);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  const catalogTopRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const hash = window.location.hash;
    const search = window.location.search;
    if (
      hash.includes("access_token=") ||
      hash.includes("error_description=") ||
      search.includes("code=") ||
      search.includes("error_description=")
    ) {
      window.location.replace(`/auth/callback${search}${hash}`);
      return;
    }

    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        setCart(JSON.parse(saved) as CartEntry[]);
      }
    } catch {
      // ignore storage errors
    }

    Promise.all([
      fetch("/api/catalog").then((r) => r.json()),
      fetch("/api/auth").then((r) => r.json()),
    ])
      .then(([catalogData, authData]) => {
        const freshItems = (catalogData.items || []) as CatalogItem[];
        setItems(freshItems);
        setSettings(catalogData.settings || null);
        setUser(authData.user || null);

        // Reconcile persisted cart against live catalog prices, stock, and active status
        setCart((prev) =>
          prev
            .map((entry) => {
              const latest = freshItems.find((i) => i.id === entry.item.id);
              if (!latest || !latest.is_active) return null;
              if (latest.track_stock && (latest.stock ?? 0) <= 0) return null;
              const maxQty = latest.track_stock ? latest.stock ?? 0 : 99;
              return { item: latest, qty: Math.min(maxQty, entry.qty) };
            })
            .filter((v): v is CartEntry => v !== null)
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Reset back to page 1 whenever filters, search, or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, categoryFilter, debouncedSearch, sortBy]);

  const pageSize = useMemo(() => {
    const raw = Number(settings?.catalog_page_size ?? 5);
    if (!Number.isFinite(raw) || raw < 1) return 5;
    return Math.min(50, Math.floor(raw));
  }, [settings?.catalog_page_size]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => {
      if (typeFilter === "all" || it.item_type === typeFilter) {
        set.add(it.category);
      }
    });
    return ["all", ...Array.from(set)];
  }, [items, typeFilter]);

  const filteredAndSortedItems = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    const list = items.filter((item) => {
      if (typeFilter !== "all" && item.item_type !== typeFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter)
        return false;
      if (q) {
        const hay = `${item.name} ${item.summary} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "price_asc") {
      sorted.sort((a, b) => a.sale_price - b.sale_price);
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => b.sale_price - a.sale_price);
    } else if (sortBy === "discount_desc") {
      sorted.sort(
        (a, b) =>
          getDiscountPercent(b.base_price, b.sale_price) -
          getDiscountPercent(a.base_price, a.sale_price)
      );
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return sorted;
  }, [items, typeFilter, categoryFilter, debouncedSearch, sortBy]);

  const totalItems = filteredAndSortedItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedItems = filteredAndSortedItems.slice(
    startIndex,
    startIndex + pageSize
  );
  const rangeStart = totalItems === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(totalItems, startIndex + paginatedItems.length);
  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  function goToPage(page: number) {
    const next = Math.max(1, Math.min(totalPages, page));
    setCurrentPage(next);
    if (catalogTopRef.current) {
      const top =
        catalogTopRef.current.getBoundingClientRect().top +
        window.scrollY -
        76;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }

  function handleAddToCart(item: CatalogItem) {
    if (item.track_stock && (item.stock ?? 0) <= 0) return;

    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        const max = item.track_stock ? item.stock ?? 0 : 99;
        const nextQty = Math.min(max, existing.qty + 1);
        return prev.map((c) =>
          c.item.id === item.id ? { ...c, item, qty: nextQty } : c
        );
      }
      return [...prev, { item, qty: 1 }];
    });

    setAddedFeedbackId(item.id);
    setTimeout(() => {
      setAddedFeedbackId((curr) => (curr === item.id ? null : curr));
    }, 1200);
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

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  }

  function openAuth(mode: "login" | "register" = "login") {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  const cartCount = cart.reduce((sum, c) => sum + c.qty, 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings?.store_name || "Katalog Aturkata"}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        onOpenAuth={openAuth}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Hero Split */}
        <section className="grid items-stretch gap-6 border-b border-[#e4e2dc] pb-8 lg:grid-cols-12 lg:gap-8 lg:pb-10">
          <div className="flex flex-col justify-between space-y-5 lg:col-span-6 lg:space-y-6 lg:py-4">
            <div className="space-y-3 sm:space-y-4">
              <p className="text-xs font-medium tracking-wide text-[#52525b]">
                Katalog Resmi · Barang, Produk Digital & Jasa Kreatif
              </p>
              <h1
                className="font-display text-2xl font-bold leading-tight tracking-tight text-[#18181b] sm:text-4xl lg:text-5xl"
                style={{ textWrap: "balance" }}
              >
                Karya terkurasi dan layanan studio dalam satu katalog.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#52525b] sm:text-base">
                {settings?.store_tagline ||
                  "Pesan template digital, perlengkapan cetak studio, dan jasa pengembangan web langsung tanpa perantara dengan invoice instan."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-4">
              <a
                href="#daftar-katalog"
                className="inline-flex items-center justify-center rounded-md bg-[#14532d] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#166534] transition-colors whitespace-nowrap"
              >
                Lihat Katalog
              </a>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center justify-center rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-[#18181b] hover:bg-[#f3f2ee] transition-colors whitespace-nowrap cursor-pointer"
              >
                Keranjang ({cartCount})
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-52 w-full overflow-hidden rounded-lg border border-[#e4e2dc] bg-[#f3f2ee] sm:h-80 lg:h-full">
              <img
                src="/images/hero-studio.webp"
                alt="Ruang kerja kreatif Katalog Aturkata"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Sticky Mobile Type Tabs (Semua | Barang | Jasa) + Desktop Filter & Search Bar */}
        <section
          id="daftar-katalog"
          ref={catalogTopRef}
          className="pt-4 sm:pt-8"
        >
          {/* Sticky bar on mobile so Semua | Barang | Jasa floats below top navbar */}
          <div className="sticky top-[61px] z-20 -mx-4 border-b border-[#e4e2dc] bg-[#fafaf8]/95 px-4 py-2.5 backdrop-blur-sm md:static md:mx-0 md:border-b-0 md:bg-transparent md:p-0">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div
                role="tablist"
                aria-label="Filter tipe katalog"
                className="grid w-full grid-cols-3 items-center gap-1 rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-1 md:inline-flex md:w-fit"
              >
                {(
                  [
                    { id: "all", label: "Semua" },
                    { id: "goods", label: "Barang" },
                    { id: "service", label: "Jasa" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={typeFilter === tab.id}
                    onClick={() => {
                      setTypeFilter(tab.id);
                      setCategoryFilter("all");
                    }}
                    className={`rounded px-3 py-1.5 text-center text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer md:px-4 ${
                      typeFilter === tab.id
                        ? "bg-white text-[#18181b] shadow-xs"
                        : "text-[#52525b] hover:text-[#18181b]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Desktop search + sort inline */}
              <div className="hidden md:flex items-center gap-2.5">
                <div className="relative w-64">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717a]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Cari barang atau jasa..."
                    aria-label="Cari katalog"
                    className="w-full rounded-md border border-[#d4d2cb] bg-white py-2 pl-9 pr-3 text-sm text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:outline-none"
                  />
                </div>

                <div className="relative flex items-center">
                  <SlidersHorizontal
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#71717a]"
                    aria-hidden="true"
                  />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Urutkan katalog"
                    className="rounded-md border border-[#d4d2cb] bg-white py-2 pl-8 pr-3 text-xs font-medium text-[#18181b] focus:border-[#14532d] focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Terbaru</option>
                    <option value="price_asc">Harga Terendah</option>
                    <option value="price_desc">Harga Tertinggi</option>
                    <option value="discount_desc">Diskon Terbesar</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile search + sort */}
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto] md:hidden">
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717a]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari barang atau jasa..."
                aria-label="Cari katalog"
                className="w-full rounded-md border border-[#d4d2cb] bg-white py-2 pl-9 pr-3 text-sm text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:outline-none"
              />
            </div>

            <div className="relative flex items-center">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#71717a]"
                aria-hidden="true"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Urutkan katalog"
                className="w-full rounded-md border border-[#d4d2cb] bg-white py-2 pl-8 pr-3 text-xs font-medium text-[#18181b] focus:border-[#14532d] focus:outline-none cursor-pointer"
              >
                <option value="newest">Urut: Terbaru</option>
                <option value="price_asc">Harga Terendah</option>
                <option value="price_desc">Harga Tertinggi</option>
                <option value="discount_desc">Diskon Terbesar</option>
              </select>
            </div>
          </div>

          {/* Category filter row */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 sm:mt-4">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? "border-[#14532d] bg-[#14532d] text-white"
                    : "border-[#e4e2dc] bg-white text-[#52525b] hover:border-[#d4d2cb] hover:text-[#18181b]"
                }`}
              >
                {cat === "all" ? "Semua Kategori" : cat}
              </button>
            ))}
          </div>

          {/* Results summary */}
          {!loading && totalItems > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525b]">
              <p className="tabular-nums">
                Menampilkan{" "}
                <strong className="font-semibold text-[#18181b]">
                  {rangeStart}–{rangeEnd}
                </strong>{" "}
                dari{" "}
                <strong className="font-semibold text-[#18181b]">
                  {totalItems}
                </strong>{" "}
                item
              </p>
              {totalPages > 1 && (
                <p className="font-mono text-[11px] tabular-nums">
                  Halaman {safePage} / {totalPages}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Catalog Grid */}
        <section className="mt-4 pb-16 sm:mt-6 sm:pb-20">
          {loading ? (
            <div className="space-y-4">
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-2 text-xs font-medium text-[#52525b]"
              >
                <LoadingSpinner className="h-3.5 w-3.5 text-[#14532d]" />
                <span>Memuat daftar katalog terbaru...</span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="animate-pulse rounded-lg border border-[#e4e2dc] bg-white p-4"
                  >
                    <div className="aspect-[4/3] w-full rounded bg-[#f3f2ee]" />
                    <div className="mt-4 h-4 w-2/3 rounded bg-[#f3f2ee]" />
                    <div className="mt-2 h-3 w-full rounded bg-[#f3f2ee]" />
                    <div className="mt-6 h-8 w-full rounded bg-[#f3f2ee]" />
                  </div>
                ))}
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-12 text-center">
              <p className="font-display text-base font-semibold text-[#18181b]">
                Katalog belum memiliki item
              </p>
              <p className="mt-1 text-xs text-[#52525b]">
                Produk dan jasa yang Anda tambahkan melalui Dashboard Admin akan
                langsung tampil di sini.
              </p>
            </div>
          ) : totalItems === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-12 text-center">
              <p className="font-display text-base font-semibold text-[#18181b]">
                Tidak ada item yang sesuai filter
              </p>
              <p className="mt-1 text-xs text-[#52525b]">
                Coba ubah kata kunci pencarian atau pilih kategori lain.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setTypeFilter("all");
                  setCategoryFilter("all");
                  setSortBy("newest");
                }}
                className="mt-4 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-4 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">
                {paginatedItems.map((item) => {
                  const discountPct = getDiscountPercent(
                    item.base_price,
                    item.sale_price
                  );
                  const outOfStock = item.track_stock && (item.stock ?? 0) <= 0;
                  const justAdded = addedFeedbackId === item.id;

                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-lg border border-[#e4e2dc] bg-white transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <ItemMedia item={item} />

                      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-[#52525b]">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-medium text-[#18181b]">
                                {item.item_type === "goods" ? "Barang" : "Jasa"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{item.category}</span>
                            </div>
                            {discountPct > 0 && (
                              <span className="font-mono font-semibold text-[#14532d] shrink-0 tabular-nums">
                                -{discountPct}%
                              </span>
                            )}
                          </div>

                          <h2 className="mt-2 font-display text-base font-semibold leading-snug text-[#18181b]">
                            <Link
                              href={`/produk/${encodeURIComponent(item.slug)}`}
                              className="hover:text-[#14532d] hover:underline"
                            >
                              {item.name}
                            </Link>
                          </h2>

                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52525b]">
                            {item.summary}
                          </p>
                        </div>

                        <div className="mt-5 space-y-4 border-t border-[#e4e2dc] pt-4">
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="font-display text-lg font-bold text-[#18181b] tabular-nums">
                                {formatRupiah(item.sale_price)}
                              </span>
                              {item.base_price > item.sale_price && (
                                <span className="text-xs text-[#71717a] line-through tabular-nums">
                                  {formatRupiah(item.base_price)}
                                </span>
                              )}
                            </div>

                            <span className="text-[11px] font-medium text-[#52525b] tabular-nums whitespace-nowrap">
                              {item.item_type === "service"
                                ? item.estimated_duration || "Tersedia"
                                : item.track_stock
                                ? outOfStock
                                  ? "Habis"
                                  : `Stok: ${item.stock}`
                                : "Tersedia"}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setDetailItem(item)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Detail</span>
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleAddToCart(item)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#14532d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:cursor-not-allowed disabled:bg-[#d4d2cb] disabled:text-[#71717a] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {justAdded ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Ditambah</span>
                                </>
                              ) : (
                                <>
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>
                                    {outOfStock ? "Habis" : "Keranjang"}
                                  </span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <nav
                  aria-label="Navigasi halaman katalog"
                  className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-[#e4e2dc] pt-6 sm:mt-10"
                >
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Sebelumnya</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {pageNumbers.map((entry, idx) =>
                      entry === "..." ? (
                        <span
                          key={`ellipsis-${idx}`}
                          className="px-2 text-xs text-[#71717a]"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          onClick={() => goToPage(entry)}
                          aria-current={entry === safePage ? "page" : undefined}
                          className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 font-mono text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                            entry === safePage
                              ? "border-[#14532d] bg-[#14532d] text-white"
                              : "border-[#d4d2cb] bg-white text-[#18181b] hover:bg-[#f3f2ee]"
                          }`}
                        >
                          {entry}
                        </button>
                      )
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] disabled:cursor-not-allowed disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    <span className="hidden sm:inline">Berikutnya</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </main>

      <SiteFooter storeName={settings?.store_name || "Katalog Aturkata"} />

      <FloatingWhatsApp
        phoneNumber={settings?.wa_primary_number}
        storeName={settings?.store_name || "Katalog Aturkata"}
      />

      <ItemDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        onAddToCart={handleAddToCart}
      />

      {settings && (
        <CheckoutDrawer
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          cart={cart}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveFromCart}
          onClearCart={() => setCart([])}
          settings={settings}
          user={user}
          onOpenAuth={() => openAuth("login")}
        />
      )}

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
