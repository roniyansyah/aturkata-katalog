"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ClipboardList,
  Package,
  TicketPercent,
  BarChart3,
  Settings,
  Lock,
  Users,
  AlertTriangle,
} from "lucide-react";
import type {
  AdminUserView,
  CatalogItem,
  Order,
  PasswordResetRequest,
  StoreSettings,
  UserSession,
  Voucher,
} from "@/types/catalog";
import { formatRupiah } from "@/lib/format";
import { Navbar } from "@/components/Navbar";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { CatalogTab } from "@/components/admin/CatalogTab";
import { VouchersTab } from "@/components/admin/VouchersTab";
import { FinanceTab } from "@/components/admin/FinanceTab";
import { SettingsTab } from "@/components/admin/SettingsTab";
import { UserManagementTab } from "@/components/admin/UserManagementTab";

type AdminTab =
  | "orders"
  | "catalog"
  | "vouchers"
  | "users"
  | "finance"
  | "settings";

export default function AdminDashboardPage() {
  const [user, setUser] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);

  const [tab, setTab] = useState<AdminTab>("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserView[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequest[]>(
    []
  );
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [dbWriteReady, setDbWriteReady] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  const loadAdminData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [ordRes, catRes, vchRes, setRes, usrRes, rstRes] = await Promise.all([
        fetch("/api/orders").then((r) => r.json()),
        fetch("/api/catalog?all=1").then((r) => r.json()),
        fetch("/api/vouchers").then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
        fetch("/api/admin/users").then((r) => r.json()),
        fetch("/api/auth/reset-password").then((r) => r.json()),
      ]);
      setOrders(ordRes.orders || []);
      setItems(catRes.items || []);
      setVouchers(vchRes.vouchers || []);
      setSettings(setRes.settings || null);
      setAdminUsers(usrRes.users || []);
      setResetRequests(rstRes.requests || []);
      if (typeof usrRes.dbWriteReady === "boolean") {
        setDbWriteReady(usrRes.dbWriteReady);
      }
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

  const pendingResetCount = useMemo(
    () => resetRequests.filter((r) => r.status === "pending").length,
    [resetRequests]
  );

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof ClipboardList;
    badge?: number;
  }> = [
    { id: "orders", label: "Pesanan & Bukti Bayar", icon: ClipboardList },
    { id: "catalog", label: "Katalog (Barang & Jasa)", icon: Package },
    { id: "vouchers", label: "Voucher & Promo", icon: TicketPercent },
    {
      id: "users",
      label: "User Management",
      icon: Users,
      badge: pendingResetCount > 0 ? pendingResetCount : undefined,
    },
    { id: "finance", label: "Laporan Keuangan", icon: BarChart3 },
    { id: "settings", label: "Pengaturan Toko & WA", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#fafaf8] text-[#18181b]">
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
              Halaman ini hanya dapat diakses oleh akun Supabase dengan peran{" "}
              <span className="font-mono">admin</span> pada tabel{" "}
              <span className="font-mono">profiles</span>.
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthOpen(true);
                }}
                className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
              >
                Masuk dengan Akun Admin
              </button>
            </div>
          </div>
        </main>
      ) : (
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:flex-row lg:gap-8 lg:px-8">
          {/* Sidebar */}
          <aside className="w-full shrink-0 lg:w-64">
            <div className="mb-3 border-b border-[#e4e2dc] pb-3 sm:mb-4">
              <p className="text-xs font-medium text-[#52525b]">
                Panel Pengelola
              </p>
              <h1 className="font-display text-lg font-bold text-[#18181b]">
                Dashboard Admin
              </h1>
            </div>

            <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:flex-col lg:pb-0">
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
                    <span className="flex-1 text-left">{item.label}</span>
                    {typeof item.badge === "number" && (
                      <span
                        className={`font-mono text-[11px] font-bold tabular-nums ${
                          active ? "text-white" : "text-amber-700"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="min-w-0 flex-1 space-y-6">
            {!dbWriteReady && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    Penulisan ke Supabase belum aktif
                  </p>
                  <p className="mt-0.5">
                    Tambahkan{" "}
                    <code className="font-mono font-semibold">
                      SUPABASE_SECRET_KEY
                    </code>{" "}
                    (kunci <code className="font-mono">sb_secret_...</code>) di
                    environment <code className="font-mono">.env.local</code> /
                    Vercel agar semua perubahan katalog, voucher, pesanan, user,
                    dan pengaturan toko tersimpan ke database Supabase.
                  </p>
                </div>
              </div>
            )}

            {/* 4 Key Metrics */}
            <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-3.5 sm:p-4">
                <p className="text-[11px] sm:text-xs text-[#52525b]">
                  Total Omzet Kotor (Paid)
                </p>
                <p className="mt-1 font-mono text-base sm:text-xl font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(kpi.grossPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-3.5 sm:p-4">
                <p className="text-[11px] sm:text-xs text-[#52525b]">
                  Total Diskon & Voucher
                </p>
                <p className="mt-1 font-mono text-base sm:text-xl font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(kpi.discountPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-3.5 sm:p-4">
                <p className="text-[11px] sm:text-xs text-[#52525b]">
                  Pendapatan Bersih (Paid)
                </p>
                <p className="mt-1 font-mono text-base sm:text-xl font-bold text-[#14532d] tabular-nums">
                  {formatRupiah(kpi.netPaid)}
                </p>
              </div>
              <div className="rounded-lg border border-[#e4e2dc] bg-white p-3.5 sm:p-4">
                <p className="text-[11px] sm:text-xs text-[#52525b]">
                  Menunggu Verifikasi
                </p>
                <p className="mt-1 font-mono text-base sm:text-xl font-bold text-amber-700 tabular-nums">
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
                {tab === "users" && (
                  <UserManagementTab
                    users={adminUsers}
                    resetRequests={resetRequests}
                    currentUserId={user.id}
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
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={async (u) => {
          setUser(u);
          if (u.role === "admin") await loadAdminData();
        }}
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
