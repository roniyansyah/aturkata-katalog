"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import type {
  InvoiceStatus,
  Order,
  StoreSettings,
  UserSession,
} from "@/types/catalog";
import { formatDateId, formatRupiah } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";
import { LoadingCard, LoadingSpinner } from "@/components/ui/LoadingState";

export default function OrdersLookupPage() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);

  // Tab switch when logged in (keeps own history intact while checking guest invoice)
  const [activeTab, setActiveTab] = useState<"history" | "guest">("history");

  // Guest lookup state (separate from user's own order history)
  const [invoiceInput, setInvoiceInput] = useState("");
  const [wa4Input, setWa4Input] = useState("");
  const [guestOrders, setGuestOrders] = useState<Order[]>([]);
  const [guestLoading, setGuestLoading] = useState(false);
  const [guestLookupRan, setGuestLookupRan] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  // Logged-in history search & filter state
  const [historySearch, setHistorySearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | InvoiceStatus>("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function loadInitial() {
    setLoading(true);
    try {
      const [authRes, settingsRes, ordersRes] = await Promise.all([
        fetch("/api/auth").then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
        fetch("/api/orders").then((r) => r.json()),
      ]);
      const nextUser = authRes.user || null;
      setUser(nextUser);
      setSettings(settingsRes.settings || null);
      setOrders(nextUser ? ordersRes.orders || [] : []);
      if (nextUser) {
        setActiveTab("history");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  async function handleGuestLookup(e: React.FormEvent) {
    e.preventDefault();
    setGuestLoading(true);
    setGuestLookupRan(true);
    setGuestError(null);
    try {
      const qs = new URLSearchParams({
        invoice: invoiceInput.trim(),
        wa4: wa4Input.trim(),
      });
      const res = await fetch(`/api/orders?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setGuestOrders([]);
        setGuestError(data.error || "Gagal memeriksa invoice.");
        return;
      }
      setGuestOrders(data.orders || []);
    } catch {
      setGuestOrders([]);
      setGuestError("Terjadi gangguan jaringan saat memeriksa invoice.");
    } finally {
      setGuestLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
    setOrders([]);
    setActiveTab("guest");
    setGuestOrders([]);
    setGuestLookupRan(false);
    setGuestError(null);
  }

  const displayedOrders = useMemo(() => {
    if (!user) return guestOrders;

    const q = historySearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.invoice_status !== statusFilter) {
        return false;
      }

      const createdMs = new Date(order.created_at).getTime();
      if (startDate) {
        const minMs = new Date(`${startDate}T00:00:00`).getTime();
        if (createdMs < minMs) return false;
      }
      if (endDate) {
        const maxMs = new Date(`${endDate}T23:59:59`).getTime();
        if (createdMs > maxMs) return false;
      }

      if (q) {
        const itemsText = order.items.map((it) => it.item_name).join(" ");
        const hay = `${order.invoice_number} ${order.id} ${itemsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [user, orders, guestOrders, historySearch, statusFilter, startDate, endDate]);

  const showGuestPanel = !user || activeTab === "guest";
  const activeOrders = showGuestPanel ? guestOrders : displayedOrders;
  const activeLoading = showGuestPanel ? guestLoading : loading;

  return (
    <div className="flex min-h-screen flex-col bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings?.store_name || "Katalog Aturkata"}
        user={user}
        onOpenAuth={(mode = "login") => {
          setAuthMode(mode);
          setAuthOpen(true);
        }}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="border-b border-[#e4e2dc] pb-6">
          <h1 className="font-display text-2xl font-bold text-[#18181b] sm:text-3xl">
            {user ? "Pesanan & Cek Invoice" : "Cek Pesanan"}
          </h1>
          <p className="mt-1.5 text-sm text-[#52525b]">
            {user
              ? `Kelola riwayat pesanan akun ${user.full_name} (${user.email}) atau cek invoice tamu milik orang lain.`
              : "Lacak tagihan guest checkout menggunakan nomor invoice dan 4 digit terakhir WhatsApp Anda."}
          </p>

          {user && (
            <div
              role="tablist"
              aria-label="Mode halaman pesanan"
              className="mt-5 inline-flex items-center gap-1 rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "history"}
                onClick={() => setActiveTab("history")}
                className={`rounded px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === "history"
                    ? "bg-white text-[#18181b] shadow-xs"
                    : "text-[#52525b] hover:text-[#18181b]"
                }`}
              >
                Riwayat Pesanan Saya
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "guest"}
                onClick={() => setActiveTab("guest")}
                className={`rounded px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === "guest"
                    ? "bg-white text-[#18181b] shadow-xs"
                    : "text-[#52525b] hover:text-[#18181b]"
                }`}
              >
                Cek Invoice Tamu
              </button>
            </div>
          )}
        </div>

        {/* Guest Lookup Form (accessible for guests AND logged-in users) */}
        {showGuestPanel && (
          <form
            onSubmit={handleGuestLookup}
            className="mt-6 grid gap-3 rounded-lg border border-[#e4e2dc] bg-white p-5 sm:grid-cols-12"
          >
            {user && (
              <p className="text-xs text-[#52525b] sm:col-span-12">
                Masukkan nomor invoice dan 4 digit terakhir WhatsApp pembeli untuk melihat tagihan orang lain tanpa mengubah riwayat pesanan akun Anda.
              </p>
            )}
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-[#18181b]">
                Nomor Invoice
              </label>
              <input
                type="text"
                required
                value={invoiceInput}
                onChange={(e) => setInvoiceInput(e.target.value.toUpperCase())}
                placeholder="INV-20261212-7731"
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono text-xs uppercase text-[#18181b] focus:border-[#14532d] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-[#18181b]">
                4 Digit Akhir WA
              </label>
              <input
                type="text"
                required
                maxLength={4}
                value={wa4Input}
                onChange={(e) =>
                  setWa4Input(e.target.value.replace(/\D/g, ""))
                }
                placeholder="9900"
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono text-xs text-[#18181b] focus:border-[#14532d] focus:outline-none"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={guestLoading}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
              >
                {guestLoading ? (
                  <LoadingSpinner className="h-3.5 w-3.5" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                <span>{guestLoading ? "Mencari..." : "Cari Invoice"}</span>
              </button>
            </div>
            {guestError && (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:col-span-12">
                {guestError}
              </p>
            )}
          </form>
        )}

        {/* Logged-in History Search & Filter Controls */}
        {!showGuestPanel && (
          <div className="mt-6 grid grid-cols-2 gap-3 rounded-lg border border-[#e4e2dc] bg-white p-4 sm:grid-cols-12">
            <div className="relative col-span-2 sm:col-span-5">
              <label className="block text-[11px] font-medium text-[#52525b]">
                Cari ID Pesanan / Produk
              </label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]" />
                <input
                  type="search"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="INV-... atau nama produk"
                  className="w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] py-1.5 pl-8 pr-3 text-xs text-[#18181b] focus:border-[#14532d] focus:outline-none"
                />
              </div>
            </div>

            <div className="col-span-2 sm:col-span-3">
              <label className="block text-[11px] font-medium text-[#52525b]">
                Status Pesanan
              </label>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | InvoiceStatus)
                }
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 text-xs text-[#18181b]"
              >
                <option value="all">Semua Status</option>
                <option value="unpaid">Unpaid (Belum Bayar)</option>
                <option value="paid">Paid (Lunas)</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className="col-span-1 sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#52525b]">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2 py-1.5 text-xs text-[#18181b]"
              />
            </div>

            <div className="col-span-1 sm:col-span-2">
              <label className="block text-[11px] font-medium text-[#52525b]">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-2 py-1.5 text-xs text-[#18181b]"
              />
            </div>

            {(historySearch || statusFilter !== "all" || startDate || endDate) && (
              <div className="col-span-2 flex justify-end sm:col-span-12">
                <button
                  type="button"
                  onClick={() => {
                    setHistorySearch("");
                    setStatusFilter("all");
                    setStartDate("");
                    setEndDate("");
                  }}
                  className="text-xs font-semibold text-[#14532d] hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>
        )}

        <section className="mt-6 sm:mt-8">
          {activeLoading ? (
            <LoadingCard
              label={
                showGuestPanel
                  ? "Mencari data invoice..."
                  : "Memuat riwayat pesanan..."
              }
              sublabel="Mohon tunggu sebentar, sedang mengambil data terbaru."
            />
          ) : activeOrders.length === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-8 text-center">
              <p className="font-display text-base font-semibold text-[#18181b]">
                {showGuestPanel
                  ? guestLookupRan
                    ? "Pesanan tidak ditemukan"
                    : "Masukkan nomor invoice & 4 digit terakhir WA untuk melihat tagihan"
                  : orders.length === 0
                  ? "Belum ada pesanan pada akun ini"
                  : "Tidak ada pesanan yang sesuai pencarian atau filter"}
              </p>
              <p className="mt-1 text-xs text-[#52525b]">
                {showGuestPanel
                  ? user
                    ? "Pastikan nomor invoice dan 4 digit akhir WhatsApp pembeli sudah benar."
                    : "Atau masuk ke akun Pelanggan untuk melihat seluruh riwayat pesanan otomatis."
                  : "Ubah kata kunci pencarian atau pilih rentang tanggal lain."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-4 rounded-lg border border-[#e4e2dc] bg-white p-4 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#52525b]">
                      <span className="font-mono font-semibold text-[#18181b] tabular-nums">
                        {order.invoice_number}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatDateId(order.created_at)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold uppercase text-[#14532d]">
                        {order.invoice_status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#18181b] break-words">
                      {order.items
                        .map((it) => `${it.item_name} (${it.qty}x)`)
                        .join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-[#f3f2ee] pt-3 sm:border-t-0 sm:pt-0 sm:justify-end shrink-0">
                    <span className="font-mono text-sm font-bold text-[#18181b] tabular-nums">
                      {formatRupiah(order.total_amount)}
                    </span>
                    <Link
                      href={`/invoice/${order.invoice_number}?t=${order.access_token}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] whitespace-nowrap"
                    >
                      <span>Buka Invoice</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter storeName={settings?.store_name || "Katalog Aturkata"} />

      <FloatingWhatsApp
        phoneNumber={settings?.wa_primary_number}
        storeName={settings?.store_name || "Katalog Aturkata"}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => loadInitial()}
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
