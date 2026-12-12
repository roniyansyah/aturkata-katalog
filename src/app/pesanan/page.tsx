"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import type { Order, StoreSettings, UserSession } from "@/types/catalog";
import { formatDateId, formatRupiah } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";

export default function OrdersLookupPage() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const [invoiceInput, setInvoiceInput] = useState("");
  const [wa4Input, setWa4Input] = useState("");
  const [lookupRan, setLookupRan] = useState(false);

  async function loadInitial() {
    setLoading(true);
    try {
      const [authRes, settingsRes, ordersRes] = await Promise.all([
        fetch("/api/auth").then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
        fetch("/api/orders").then((r) => r.json()),
      ]);
      setUser(authRes.user || null);
      setSettings(settingsRes.settings || null);
      setOrders(ordersRes.orders || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadInitial();
  }, []);

  async function handleGuestLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setLookupRan(true);
    try {
      const qs = new URLSearchParams({
        invoice: invoiceInput.trim(),
        wa4: wa4Input.trim(),
      });
      const res = await fetch(`/api/orders?${qs.toString()}`);
      const data = await res.json();
      setOrders(data.orders || []);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
    setOrders([]);
    setLookupRan(false);
  }

  return (
    <div className="min-h-screen bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings?.store_name || "AturKata"}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="border-b border-[#e4e2dc] pb-6">
          <h1 className="font-display text-2xl font-bold text-[#18181b] sm:text-3xl">
            Riwayat & Cek Pesanan
          </h1>
          <p className="mt-1.5 text-sm text-[#52525b]">
            {user
              ? `Menampilkan riwayat pesanan untuk ${user.full_name} (${user.email}).`
              : "Lacak tagihan guest checkout menggunakan nomor invoice dan 4 digit terakhir WhatsApp Anda."}
          </p>
        </div>

        {!user && (
          <form
            onSubmit={handleGuestLookup}
            className="mt-6 grid gap-3 rounded-lg border border-[#e4e2dc] bg-white p-5 sm:grid-cols-12"
          >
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
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Cari Invoice</span>
              </button>
            </div>
          </form>
        )}

        <section className="mt-8">
          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-24 animate-pulse rounded-lg border border-[#e4e2dc] bg-white"
                />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-8 text-center">
              <p className="font-display text-base font-semibold text-[#18181b]">
                {lookupRan
                  ? "Pesanan tidak ditemukan"
                  : user
                  ? "Belum ada pesanan pada akun ini"
                  : "Masukkan nomor invoice & 4 digit terakhir WA untuk melihat tagihan"}
              </p>
              <p className="mt-1 text-xs text-[#52525b]">
                Atau masuk ke akun Pelanggan untuk melihat seluruh riwayat
                pesanan otomatis.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-4 rounded-lg border border-[#e4e2dc] bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525b]">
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
                    <p className="mt-1.5 text-sm font-medium text-[#18181b]">
                      {order.items
                        .map((it) => `${it.item_name} (${it.qty}x)`)
                        .join(", ")}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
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

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => loadInitial()}
      />
    </div>
  );
}
