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
  Menu,
  X,
  ChevronDown,
  ChevronUp,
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
import { LoadingCard, LoadingSpinner } from "@/components/ui/LoadingState";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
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

  useOverlayDismiss(mobileNavOpen, () => setMobileNavOpen(false));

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

  const activeNavItem = navItems.find((item) => item.id === tab) || navItems[0];
  const ActiveNavIcon = activeNavItem.icon;

  function handleSelectTab(nextTab: AdminTab) {
    setTab(nextTab);
    setMobileNavOpen(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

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
          <LoadingCard
            label="Memeriksa sesi admin..."
            sublabel="Mohon tunggu sebentar."
          />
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
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 pb-24 sm:px-6 sm:py-8 sm:pb-24 lg:flex-row lg:gap-8 lg:px-8 lg:pb-8">
          {/* Sidebar */}
          <aside className="w-full shrink-0 lg:w-64">
            <div className="border-b border-[#e4e2dc] pb-3 lg:mb-4">
              <p className="text-xs font-medium text-[#52525b]">
                Panel Pengelola
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="font-display text-lg font-bold text-[#18181b]">
                  Dashboard Admin
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#e4e2dc] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#18181b] lg:hidden">
                  <ActiveNavIcon className="h-3.5 w-3.5 text-[#14532d]" />
                  <span>{activeNavItem.label}</span>
                </span>
              </div>
              {dataLoading && (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#14532d]"
                >
                  <LoadingSpinner className="h-3 w-3" />
                  <span>Memperbarui data...</span>
                </p>
              )}
            </div>

            {/* Desktop Sidebar Navigation */}
            <nav
              aria-label="Navigasi Dashboard Admin"
              className="hidden lg:flex lg:flex-col lg:gap-1.5"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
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

            {/* Collapsible 4 Key Metrics (default closed across all tabs) */}
            <section className="overflow-hidden rounded-lg border border-[#e4e2dc] bg-white">
              <button
                type="button"
                onClick={() => setStatsOpen((prev) => !prev)}
                aria-expanded={statsOpen}
                aria-controls="admin-kpi-panel"
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#fafaf8] cursor-pointer sm:px-5"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-semibold text-[#18181b] sm:text-sm">
                    <BarChart3 className="h-4 w-4 shrink-0 text-[#14532d]" />
                    <span>Ringkasan Statistik</span>
                  </span>
                  {!statsOpen && (
                    <span className="text-[11px] text-[#52525b] tabular-nums">
                      {kpi.pendingCount > 0
                        ? `${kpi.pendingCount} menunggu verifikasi`
                        : "Ketuk untuk lihat omzet & pendapatan"}
                    </span>
                  )}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#14532d]">
                  <span className="hidden sm:inline">
                    {statsOpen ? "Tutup" : "Lihat Statistik"}
                  </span>
                  {statsOpen ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              {statsOpen && (
                <div
                  id="admin-kpi-panel"
                  className="grid grid-cols-1 gap-2.5 border-t border-[#e4e2dc] bg-[#fafaf8] p-3 sm:grid-cols-2 sm:gap-3.5 sm:p-4 xl:grid-cols-4"
                >
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#e4e2dc] bg-white px-3.5 py-3 sm:block sm:p-4">
                    <p className="text-[11px] font-medium text-[#52525b] sm:text-xs">
                      Total Omzet Kotor (Paid)
                    </p>
                    <p className="font-mono text-sm font-bold text-[#18181b] tabular-nums whitespace-nowrap sm:mt-1 sm:text-lg">
                      {formatRupiah(kpi.grossPaid)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#e4e2dc] bg-white px-3.5 py-3 sm:block sm:p-4">
                    <p className="text-[11px] font-medium text-[#52525b] sm:text-xs">
                      Total Diskon & Voucher
                    </p>
                    <p className="font-mono text-sm font-bold text-[#18181b] tabular-nums whitespace-nowrap sm:mt-1 sm:text-lg">
                      {formatRupiah(kpi.discountPaid)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-[#14532d]/20 bg-[#14532d]/[0.04] px-3.5 py-3 sm:block sm:p-4">
                    <p className="text-[11px] font-medium text-[#14532d] sm:text-xs">
                      Pendapatan Bersih (Paid)
                    </p>
                    <p className="font-mono text-sm font-bold text-[#14532d] tabular-nums whitespace-nowrap sm:mt-1 sm:text-lg">
                      {formatRupiah(kpi.netPaid)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-3 sm:block sm:p-4">
                    <p className="text-[11px] font-medium text-amber-900 sm:text-xs">
                      Menunggu Verifikasi
                    </p>
                    <p className="font-mono text-sm font-bold text-amber-700 tabular-nums whitespace-nowrap sm:mt-1 sm:text-lg">
                      {kpi.pendingCount} pesanan
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Tab Viewport */}
            {dataLoading && orders.length === 0 ? (
              <LoadingCard
                label="Memuat data Dashboard Admin..."
                sublabel="Mengambil pesanan, katalog, voucher, pengguna, dan pengaturan toko."
              />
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

          {/* Mobile Floating Bottom-Left Side Panel Trigger */}
          <div className="fixed bottom-4 left-4 z-40 lg:hidden no-print">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-expanded={mobileNavOpen}
              aria-controls="admin-mobile-side-panel"
              aria-label="Buka menu navigasi admin"
              className="relative inline-flex items-center gap-2 rounded-lg border border-[#14532d] bg-[#14532d] px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-[#166534] cursor-pointer"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4 shrink-0" />
              ) : (
                <Menu className="h-4 w-4 shrink-0" />
              )}
              <span>Menu Admin</span>
              {pendingResetCount > 0 && !mobileNavOpen && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-amber-400 px-1 font-mono text-[10px] font-bold text-[#18181b] tabular-nums">
                  {pendingResetCount}
                </span>
              )}
            </button>
          </div>

          {/* Mobile Floating Bottom-Left Side Panel */}
          {mobileNavOpen && (
            <div
              className="fixed inset-0 z-50 bg-black/40 lg:hidden no-print"
              role="dialog"
              aria-modal="true"
              aria-label="Menu Dashboard Admin"
              onClick={(e) => {
                if (e.target === e.currentTarget) setMobileNavOpen(false);
              }}
            >
              <aside
                id="admin-mobile-side-panel"
                className="fixed bottom-4 left-4 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#e4e2dc] bg-[#fafaf8] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[#e4e2dc] bg-white px-4 py-3">
                  <div>
                    <p className="text-[10px] font-medium text-[#52525b]">
                      Panel Pengelola
                    </p>
                    <p className="font-display text-sm font-bold text-[#18181b]">
                      Menu Admin
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileNavOpen(false)}
                    aria-label="Tutup menu admin"
                    className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <nav
                  aria-label="Daftar menu admin mobile"
                  className="max-h-[60vh] space-y-1 overflow-y-auto p-2.5"
                >
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTab(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? "bg-[#14532d] text-white"
                            : "text-[#18181b] hover:bg-[#f3f2ee]"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? "text-white" : "text-[#52525b]"
                          }`}
                        />
                        <span className="flex-1 truncate">{item.label}</span>
                        {typeof item.badge === "number" && (
                          <span
                            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-md px-1 font-mono text-[10px] font-bold tabular-nums ${
                              active
                                ? "bg-white/20 text-white"
                                : "bg-amber-100 text-amber-800"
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
            </div>
          )}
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
