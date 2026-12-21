"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { X, Minus, Plus, Trash2, Tag, ArrowRight, Check } from "lucide-react";
import type {
  CartEntry,
  PaymentMethod,
  PublicVoucher,
  StoreSettings,
  UserSession,
  VoucherEvaluationResult,
} from "@/types/catalog";
import { formatDateId, formatRupiah, getScopeLabel } from "@/lib/format";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { LoadingSpinner } from "@/components/ui/LoadingState";

interface CheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartEntry[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  settings: StoreSettings;
  user: UserSession | null;
  onUserUpdate?: (updated: UserSession) => void;
  onOpenAuth: () => void;
}

export function CheckoutDrawer({
  open,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  settings,
  user,
  onUserUpdate,
  onOpenAuth,
}: CheckoutDrawerProps) {
  const router = useRouter();
  const [customerName, setCustomerName] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("manual");
  const [saveWaToProfile, setSaveWaToProfile] = useState(true);

  const [voucherInput, setVoucherInput] = useState("");
  const [voucherEval, setVoucherEval] =
    useState<VoucherEvaluationResult | null>(null);
  const [voucherLoading, setVoucherLoading] = useState(false);

  const [publicVouchers, setPublicVouchers] = useState<PublicVoucher[]>([]);
  const [publicVouchersLoading, setPublicVouchersLoading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user) {
      setCustomerName((prev) => prev || user.full_name || "");
      setCustomerWhatsapp((prev) => prev || user.whatsapp || "");
      setCustomerEmail((prev) => prev || user.email || "");
    }
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setPublicVouchersLoading(true);
    fetch("/api/vouchers/public")
      .then((res) =>
        (res.ok ? res.json() : { vouchers: [] }) as Promise<{
          vouchers?: PublicVoucher[];
        }>
      )
      .then((data) => {
        if (!cancelled) {
          setPublicVouchers(Array.isArray(data.vouchers) ? data.vouchers : []);
        }
      })
      .catch(() => {
        if (!cancelled) setPublicVouchers([]);
      })
      .finally(() => {
        if (!cancelled) setPublicVouchersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open]);

  // Re-validate applied voucher automatically whenever cart quantities change
  useEffect(() => {
    if (!voucherEval?.valid || !voucherEval.code) return;
    if (cart.length === 0) {
      setVoucherEval(null);
      return;
    }

    let cancelled = false;
    fetch("/api/vouchers/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: voucherEval.code,
        cart: cart.map((c) => ({ itemId: c.item.id, qty: c.qty })),
      }),
    })
      .then((res) => res.json())
      .then((data: VoucherEvaluationResult) => {
        if (!cancelled) setVoucherEval(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [cart, voucherEval?.code, voucherEval?.valid]);

  useOverlayDismiss(open, onClose);

  if (!open) return null;

  const baseSubtotal = cart.reduce(
    (sum, entry) => sum + entry.item.base_price * entry.qty,
    0
  );
  const saleSubtotal = cart.reduce(
    (sum, entry) => sum + entry.item.sale_price * entry.qty,
    0
  );
  const itemDiscount = Math.max(0, baseSubtotal - saleSubtotal);
  const voucherDiscount = voucherEval?.valid ? voucherEval.discountAmount : 0;
  const totalPayable = Math.max(0, saleSubtotal - voucherDiscount);

  const canUseDuitku = Boolean(
    settings.duitku_enabled && settings.duitku_credentials_configured
  );

  async function applyVoucherCode(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    setVoucherInput(code);
    setVoucherLoading(true);
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          cart: cart.map((c) => ({ itemId: c.item.id, qty: c.qty })),
        }),
      });
      const data = (await res.json()) as VoucherEvaluationResult;
      setVoucherEval(data);
    } catch {
      setVoucherEval({
        valid: false,
        code,
        discountAmount: 0,
        eligibleSubtotal: 0,
        scope: "all",
        scopeLabel: "Semua Item",
        message: "Gagal memvalidasi voucher.",
      });
    } finally {
      setVoucherLoading(false);
    }
  }

  async function handleApplyVoucher() {
    await applyVoucherCode(voucherInput);
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const shouldSaveWa = Boolean(user && !user.whatsapp && saveWaToProfile);
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerWhatsapp,
          customerEmail,
          customerNotes,
          paymentMethod:
            paymentMethod === "duitku" && canUseDuitku ? "duitku" : "manual",
          voucherCode: voucherEval?.valid ? voucherEval.code : null,
          saveWhatsappToProfile: shouldSaveWa,
          cart: cart.map((c) => ({ itemId: c.item.id, qty: c.qty })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Gagal membuat pesanan.");
        return;
      }

      if (data.updatedUser) {
        onUserUpdate?.(data.updatedUser as UserSession);
      }

      onClearCart();
      onClose();
      router.push(data.invoiceUrl);
    } catch {
      setSubmitError("Terjadi gangguan jaringan saat membuat pesanan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-hairline bg-canvas shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline px-6 py-4">
          <div>
            <h2
              id="checkout-drawer-title"
              className="font-display text-lg font-semibold text-ink"
            >
              Keranjang & Checkout
            </h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {cart.reduce((s, c) => s + c.qty, 0)} item dipilih
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang"
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-base font-semibold text-ink">
              Keranjang Anda masih kosong
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-ink-muted">
              Pilih produk digital, barang studio, atau layanan jasa di katalog
              untuk membuat pesanan dan invoice.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 rounded-md border border-stroke bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
            >
              Jelajahi Katalog
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleCheckout}
            className="flex flex-1 flex-col overflow-hidden"
          >
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Item list */}
              <div className="space-y-3">
                {cart.map((entry) => {
                  const maxStock = entry.item.track_stock
                    ? entry.item.stock ?? 0
                    : 99;
                  return (
                    <div
                      key={entry.item.id}
                      className="flex items-start justify-between gap-3 border-b border-hairline pb-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-[11px] font-medium text-ink-muted">
                          <span>
                            {entry.item.item_type === "goods"
                              ? "Barang"
                              : "Jasa"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{entry.item.category}</span>
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-ink">
                          {entry.item.name}
                        </p>
                        <p className="mt-1 font-mono text-xs text-ink tabular-nums">
                          {formatRupiah(entry.item.sale_price)} × {entry.qty} ={" "}
                          <strong>
                            {formatRupiah(entry.item.sale_price * entry.qty)}
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(entry.item.id, -1)}
                          aria-label="Kurangi jumlah"
                          className="flex h-7 w-7 items-center justify-center rounded border border-stroke bg-white text-ink hover:bg-surface cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-mono text-xs font-semibold tabular-nums">
                          {entry.qty}
                        </span>
                        <button
                          type="button"
                          disabled={entry.qty >= maxStock}
                          onClick={() => onUpdateQty(entry.item.id, 1)}
                          aria-label="Tambah jumlah"
                          className="flex h-7 w-7 items-center justify-center rounded border border-stroke bg-white text-ink hover:bg-surface disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(entry.item.id)}
                          aria-label="Hapus item"
                          className="ml-1 rounded p-1.5 text-[#71717a] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional account banner */}
              {!user && (
                <div className="flex items-center justify-between gap-3 rounded-md border border-hairline bg-surface px-3.5 py-2.5 text-xs">
                  <span className="text-[#3f3f46]">
                    Punya akun? Masuk agar riwayat pesanan tersimpan otomatis.
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="font-semibold text-accent hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Masuk
                  </button>
                </div>
              )}

              {/* Buyer details */}
              <div className="space-y-3">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Data Pembeli
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink">
                      Nama Lengkap <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Misal: Nadia Kusuma"
                      className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink">
                      Nomor WhatsApp <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={customerWhatsapp}
                      onChange={(e) => setCustomerWhatsapp(e.target.value)}
                      placeholder="081234567890"
                      className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
                {user && !user.whatsapp && (
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-950">
                    <input
                      type="checkbox"
                      checked={saveWaToProfile}
                      onChange={(e) => setSaveWaToProfile(e.target.checked)}
                      className="accent-accent"
                    />
                    <span>
                      Simpan nomor WhatsApp ini ke profil akun saya secara
                      otomatis
                    </span>
                  </label>
                )}
                <div>
                  <label className="block text-xs font-medium text-ink">
                    Email <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="nama@domain.com"
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted">
                    Catatan Pesanan / Brief Singkat (opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    placeholder="Tuliskan detail ukuran, referensi, atau jadwal diskusi..."
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              {/* Targeted Voucher */}
              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Tag className="h-3.5 w-3.5 text-accent" />
                  <span>Kode Voucher / Promo</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) =>
                      setVoucherInput(e.target.value.toUpperCase())
                    }
                    placeholder="Masukkan kode voucher..."
                    className="flex-1 rounded-md border border-stroke bg-white px-3 py-2 font-mono text-xs uppercase text-ink focus:border-accent focus:outline-none"
                  />
                  {voucherEval?.valid ? (
                    <button
                      type="button"
                      onClick={() => {
                        setVoucherEval(null);
                        setVoucherInput("");
                      }}
                      className="rounded-md border border-stroke bg-white px-3.5 py-2 text-xs font-semibold text-ink-muted hover:bg-surface cursor-pointer whitespace-nowrap"
                    >
                      Hapus
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={voucherLoading || !voucherInput.trim()}
                      onClick={handleApplyVoucher}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-accent bg-white px-4 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {voucherLoading && (
                        <LoadingSpinner className="h-3.5 w-3.5" />
                      )}
                      <span>{voucherLoading ? "Cek..." : "Terapkan"}</span>
                    </button>
                  )}
                </div>
                {voucherEval && (
                  <p
                    className={`rounded-md px-3 py-2 text-xs font-medium border ${
                      voucherEval.valid
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-amber-200 bg-amber-50 text-amber-800"
                    }`}
                  >
                    {voucherEval.message}
                  </p>
                )}

                {publicVouchersLoading ? (
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-ink-muted">
                    <LoadingSpinner className="h-3 w-3 text-accent" />
                    <span>Memuat daftar voucher tersedia...</span>
                  </div>
                ) : (
                  publicVouchers.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-medium text-ink-muted">
                        Voucher promo tersedia:
                      </p>
                      <div className="space-y-1.5">
                        {publicVouchers.map((v) => {
                          const isApplied =
                            voucherEval?.valid && voucherEval.code === v.code;
                          const discountLabel =
                            v.discount_type === "percentage"
                              ? `Diskon ${v.discount_value}%`
                              : `Potongan ${formatRupiah(v.discount_value)}`;
                          return (
                            <div
                              key={v.code}
                              className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-[11px] ${
                                isApplied
                                  ? "border-accent bg-emerald-50/70"
                                  : "border-hairline bg-white"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="font-mono font-bold text-ink">
                                    {v.code}
                                  </span>
                                  <span className="font-semibold text-accent">
                                    {discountLabel}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-ink-muted">
                                  {getScopeLabel(v.voucher_scope)}
                                  {v.min_order_amount > 0
                                    ? ` · Min. ${formatRupiah(v.min_order_amount)}`
                                    : ""}
                                  {v.expires_at
                                    ? ` · s.d. ${formatDateId(v.expires_at)}`
                                    : ""}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={voucherLoading || isApplied}
                                onClick={() => applyVoucherCode(v.code)}
                                className={`inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1.5 font-semibold whitespace-nowrap cursor-pointer ${
                                  isApplied
                                    ? "bg-accent text-white"
                                    : "border border-accent bg-white text-accent hover:bg-accent hover:text-white disabled:opacity-50"
                                }`}
                              >
                                {isApplied && <Check className="h-3 w-3" />}
                                <span>{isApplied ? "Dipakai" : "Pakai"}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )
                )}
              </div>

              {/* Payment Method */}
              <div className="space-y-2.5">
                <h3 className="font-display text-sm font-semibold text-ink">
                  Metode Pembayaran
                </h3>
                <label className="flex cursor-pointer items-start gap-3 rounded-md border border-stroke bg-white p-3 hover:border-accent">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "manual"}
                    onChange={() => setPaymentMethod("manual")}
                    className="mt-1 accent-accent"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Pembayaran Manual (Transfer Bank / QRIS / E-Wallet)
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Transfer ke rekening studio, unggah bukti bayar, dan
                      konfirmasi via WhatsApp.
                    </p>
                  </div>
                </label>

                {canUseDuitku && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-md border border-stroke bg-white p-3 hover:border-accent">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "duitku"}
                      onChange={() => setPaymentMethod("duitku")}
                      className="mt-1 accent-accent"
                    />
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Pembayaran Otomatis (Duitku)
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        Virtual Account, QRIS instan, dan e-wallet terverifikasi
                        otomatis.
                      </p>
                    </div>
                  </label>
                )}
              </div>

              {submitError && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {submitError}
                </p>
              )}
            </div>

            {/* Summary & Submit */}
            <div className="border-t border-hairline bg-surface px-6 py-4 space-y-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal Harga Normal</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(baseSubtotal)}
                  </span>
                </div>
                {itemDiscount > 0 && (
                  <div className="flex justify-between text-accent">
                    <span>Diskon Katalog</span>
                    <span className="font-mono tabular-nums">
                      -{formatRupiah(itemDiscount)}
                    </span>
                  </div>
                )}
                {voucherDiscount > 0 && (
                  <div className="flex justify-between text-accent">
                    <span>
                      Voucher ({voucherEval?.code} · {voucherEval?.scopeLabel})
                    </span>
                    <span className="font-mono tabular-nums">
                      -{formatRupiah(voucherDiscount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#d8d5cc] pt-2 text-sm font-bold text-ink">
                  <span>Total Bayar</span>
                  <span className="font-mono text-base tabular-nums">
                    {formatRupiah(totalPayable)}
                  </span>
                </div>
              </div>

              {submitting && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-md border border-accent/20 bg-white px-3 py-2 text-xs font-medium text-accent"
                >
                  <LoadingSpinner className="h-3.5 w-3.5" />
                  <span>
                    Sedang memproses pesanan dan menyiapkan invoice Anda...
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-accent px-4 py-3 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting && <LoadingSpinner className="h-4 w-4" />}
                <span>
                  {submitting
                    ? "Membuat Invoice..."
                    : "Buat Pesanan & Invoice"}
                </span>
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
