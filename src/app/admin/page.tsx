"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Package,
  TicketPercent,
  BarChart3,
  Settings,
  Lock,
} from "lucide-react";
import type {
  CatalogItem,
  Order,
  StoreSettings,
  UserSession,
  Voucher,
} from "@/types/catalog";
import { formatRupiah } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { VouchersTab } from "@/components/admin/VouchersTab";
import { FinanceTab } from "@/components/admin/FinanceTab";
import { SettingsTab } from "@/components/admin/SettingsTab";

type AdminTab = "orders" | "catalog" | "vouchers" | "finance" | "settings";

export default function AdminDashboardPage() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const [tab, setTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const loadAdminData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [ordRes, catRes, vchRes, setRes] = await Promise.all([
        fetch("/api/orders").then((r) => r.json()),
        fetch("/api/catalog?all=1").then((r) => r.json()),
        fetch("/api/vouchers").then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
      ]);
      setOrders(ordRes.orders || []);
      setItems(catRes.items || []);
      setVouchers(vchRes.vouchers || []);
      setSettings(setRes.settings || null);
    } finally {
      setDataLoading(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth");
      const data = await res.json();
      setUser(data.user || null);
      if (data.user?.role === "admin") {
        await loadAdminData();
      }
    } finally {
      setAuthLoading(false);
    }
  }, [loadAdminData]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  async function handleDemoAdminLogin() {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "demo-admin" }),
    });
    const data = await res.json();
    if (res.ok && data.user) {
      setUser(data.user);
      await loadAdminData();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  }

  const kpi = useMemo(() => {
    const paid = orders.filter((o) => o.invoice_status === "paid");
    const unpaid = orders.filter((o) => o.invoice_status === "unpaid");
    const grossPaid = paid.reduce((s, o) => s + o.subtotal_amount, 0);
    const discountPaid = paid.reduce(
      (s, o) => s + o.item_discount_amount + o.voucher_discount_amount,
      0
    );
    const netPaid = paid.reduce((s, o) => s + o.total_amount, 0);
    return {
      grossPaid,
      discountPaid,
      netPaid,
      pendingCount: unpaid.length,
    };
  }, [orders]);

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof ClipboardList;
  }> = [
    { id: "orders", label: "Pesanan & Bukti Bayar", icon: ClipboardList },
    { id: "catalog", label: "Katalog (Barang & Jasa)", icon: Package },
    { id: "vouchers", label: "Voucher & Promo", icon: TicketPercent },
    { id: "finance", label: "Laporan Keuangan", icon: BarChart3 },
    { id: "settings", label: "Pengaturan Toko & WA", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings?.store_name || "AturKata"}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
      />

      {authLoading ? (
        <div className="mx-auto max-w-7xl px-4 py-12">
          <div className="h-64 animate-pulse rounded-lg border border-[#e4e2dc] bg-white" />
        </div>
      ) : user?.role !== "admin" ? (
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <div className="rounded-lg border border-[#e4e2dc] bg-white p-8 space-y-4">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-[#f3f2ee] text-[#14532d]">
              <Lock className="h-5 w-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#18181b]">
              Akses Dashboard Admin
            </h1>
            <p className="text-xs leading-relaxed text-[#52525b]">
              Halaman ini hanya dapat diakses oleh akun dengan peran{" "}
              <span className="font-mono">admin</span> untuk mengelola katalog,
              voucher bertarget, verifikasi bukti transfer, dan laporan
              keuangan.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleDemoAdminLogin}
                className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
              >
                Masuk sebagai Admin Toko (Pratinjau)
              </button>
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="w-full rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                Masuk dengan Email Admin
              </button>
            </div>
          </div>
        </main>
      ) : (
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
          {/* Sidebar */}
          <aside className="w-full shrink-0 lg:w-64">
            <div className="mb-4 border-b border-[#e4e2dc] pb-3">
              <p className="text-xs font-medium text-[#52525b]">
                Panel Pengelola
              </p>
              <h1 className="font-display text-lg font-bold text-[#18181b]">
                Dashboard Admin
              </h1>
            </div>

            <nav className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-[#14532d] text-white"
                        : "text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 flex-1 space-y-6">
            {/* 4 Key Metrics */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
                <p className="text-xs text-[#52525b]">
                  Total Omzet Kotor (Paid)
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(kpi.grossPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
                <p className="text-xs text-[#52525b]">
                  Total Diskon & Voucher
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(kpi.discountPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
                <p className="text-xs text-[#52525b]">
                  Pendapatan Bersih (Paid)
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-[#14532d] tabular-nums">
                  {formatRupiah(kpi.netPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-4">
                <p className="text-xs text-[#52525b]">
                  Menunggu Verifikasi / Unpaid
                </p>
                <p className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
                  {kpi.pendingCount} pesanan
                </p>
              </div>
            </section>

            {/* Tab Viewport */}
            {dataLoading && orders.length === 0 ? (
              <div className="h-64 animate-pulse rounded-lg border border-[#e4e2dc] bg-white" />
            ) : (
              <>
                {tab === "orders" && (
                  <OrdersTab orders={orders} onRefresh={loadAdminData} />
                )}
                {tab === "catalog" && (
                  <CatalogTab items={items} onRefresh={loadAdminData} />
                )}
                {tab === "vouchers" && (
                  <VouchersTab
                    vouchers={vouchers}
                    items={items}
                    onRefresh={loadAdminData}
                  />
                )}
                {tab === "finance" && <FinanceTab orders={orders} />}
                {tab === "settings" && settings && (
                  <SettingsTab
                    settings={settings}
                    onRefresh={loadAdminData}
                  />
                )}
              </>
            )}
          </main>
        </div>
      )}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={async (u) => {
          setUser(u);
          if (u.role === "admin") await loadAdminData();
        }}
      />
    </div>
  );
}
