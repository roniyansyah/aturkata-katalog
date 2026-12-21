"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Printer,
  Copy,
  Check,
  Upload,
  MessageCircle,
  ExternalLink,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import type { Order, StoreSettings, UserSession } from "@/types/catalog";
import {
  buildWhatsappConfirmationText,
  buildWhatsappConfirmationUrl,
  formatDateId,
  formatRupiah,
  getProofStatusLabel,
  getTargetConfirmationWhatsapp,
} from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";
import { LoadingCard, LoadingSpinner } from "@/components/ui/LoadingState";

function statusLabelInvoice(status: Order["invoice_status"]): {
  text: string;
  tone: string;
} {
  switch (status) {
    case "paid":
      return {
        text: "PAID · Lunas",
        tone: "border-emerald-300 bg-emerald-50 text-emerald-800",
      };
    case "cancelled":
      return {
        text: "CANCELLED · Dibatalkan",
        tone: "border-red-300 bg-red-50 text-red-800",
      };
    case "expired":
      return {
        text: "EXPIRED · Kedaluwarsa",
        tone: "border-zinc-300 bg-zinc-100 text-zinc-700",
      };
    default:
      return {
        text: "UNPAID · Menunggu Pembayaran",
        tone: "border-amber-300 bg-amber-50 text-amber-800",
      };
  }
}

function statusLabelFulfillment(status: Order["fulfillment_status"]): string {
  switch (status) {
    case "in_progress":
      return "IN_PROGRESS · Sedang Diproses";
    case "completed":
      return "COMPLETED · Selesai";
    default:
      return "WAITING_PAYMENT · Menunggu Pembayaran";
  }
}

function InvoicePageContent() {
  const params = useParams<{ invoice_number: string }>();
  const searchParams = useSearchParams();
  const invoiceNumber = params.invoice_number;
  const tokenParam = searchParams.get("t") || "";

  const [order, setOrder] = useState<Order | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [canUploadProof, setCanUploadProof] = useState(false);
  const [user, setUser] = useState<UserSession | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [waLast4Input, setWaLast4Input] = useState("");
  const [verifyingWa, setVerifyingWa] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [countdownText, setCountdownText] = useState("");

  const fetchInvoice = useCallback(
    async (wa4Override?: string) => {
      if (wa4Override) setVerifyingWa(true);
      try {
        const qs = new URLSearchParams();
        if (tokenParam) qs.set("t", tokenParam);
        if (wa4Override) qs.set("wa4", wa4Override);

        const [invRes, authRes] = await Promise.all([
          fetch(`/api/orders/${invoiceNumber}?${qs.toString()}`),
          fetch("/api/auth"),
        ]);
        const invData = await invRes.json();
        const authData = await authRes.json();

        setUser(authData.user || null);
        if (!invRes.ok) {
          setError(invData.error || "Invoice tidak ditemukan.");
          return;
        }
        setOrder(invData.order);
        setSettings(invData.settings);
        setCanUploadProof(Boolean(invData.canUploadProof));
      } catch {
        setError("Gagal memuat data invoice.");
      } finally {
        setLoading(false);
        if (wa4Override) setVerifyingWa(false);
      }
    },
    [invoiceNumber, tokenParam]
  );

  useEffect(() => {
    fetchInvoice();
  }, [fetchInvoice]);

  useEffect(() => {
    if (!order || order.invoice_status !== "unpaid") {
      setCountdownText("");
      return;
    }

    const updateTimer = () => {
      const diff = new Date(order.expires_at).getTime() - Date.now();
      if (diff <= 0) {
        setCountdownText("Batas waktu pembayaran berakhir");
        return;
      }
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdownText(`${hours}j ${mins}m ${secs}d tersisa`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [order]);

  function handleCopy(value: string, key: string) {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !order) return;

    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowed.includes(file.type)) {
      setUploadMsg({
        type: "err",
        text: "Format file tidak valid. Gunakan JPG, PNG, WEBP, atau PDF.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadMsg({
        type: "err",
        text: "Ukuran file maksimal 5 MB.",
      });
      return;
    }

    setUploading(true);
    setUploadMsg(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1280, 0.8);
      const res = await fetch(`/api/orders/${order.invoice_number}/proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: tokenParam,
          waLast4: waLast4Input.trim(),
          dataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
          sizeBytes: compressed.sizeBytes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setUploadMsg({
          type: "err",
          text: data.error || "Gagal mengunggah bukti pembayaran.",
        });
        return;
      }

      setOrder(data.order);
      setCanUploadProof(true);
      setUploadMsg({
        type: "ok",
        text: "Bukti pembayaran berhasil diunggah. Silakan lanjutkan konfirmasi WhatsApp bila diperlukan.",
      });
    } catch {
      setUploadMsg({
        type: "err",
        text: "Gagal memproses gambar bukti bayar.",
      });
    } finally {
      setUploading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
    fetchInvoice();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#fafaf8]">
        <Navbar
          user={user}
          onOpenAuth={(mode = "login") => {
            setAuthMode(mode);
            setAuthOpen(true);
          }}
          onOpenProfile={() => setProfileOpen(true)}
          onLogout={handleLogout}
        />
        <div className="mx-auto max-w-4xl px-4 py-12">
          <LoadingCard
            label="Memuat detail invoice..."
            sublabel="Menyiapkan rincian tagihan dan instruksi pembayaran."
          />
        </div>
      </div>
    );
  }

  if (error || !order || !settings) {
    return (
      <div className="min-h-screen bg-[#fafaf8]">
        <Navbar
          user={user}
          onOpenAuth={(mode = "login") => {
            setAuthMode(mode);
            setAuthOpen(true);
          }}
          onOpenProfile={() => setProfileOpen(true)}
          onLogout={handleLogout}
        />
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="font-display text-2xl font-bold text-[#18181b]">
            Invoice Tidak Ditemukan
          </h1>
          <p className="mt-2 text-sm text-[#52525b]">
            {error || "Periksa kembali nomor invoice yang Anda buka."}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#14532d] px-4 py-2 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Katalog</span>
          </Link>
        </div>
      </div>
    );
  }

  const invBadge = statusLabelInvoice(order.invoice_status);
  const waConfirmUrl = buildWhatsappConfirmationUrl(order, settings);
  const waConfirmText = buildWhatsappConfirmationText(order, settings);
  const targetWaNumber = getTargetConfirmationWhatsapp(settings);
  const proofStatus = getProofStatusLabel(order);

  return (
    <div className="flex min-h-screen flex-col bg-[#fafaf8] text-[#18181b]">
      <Navbar
        storeName={settings.store_name}
        user={user}
        onOpenAuth={(mode = "login") => {
          setAuthMode(mode);
          setAuthOpen(true);
        }}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Action Strip */}
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52525b] hover:text-[#18181b]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Katalog</span>
          </Link>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md border border-[#d4d2cb] bg-white px-4 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Main Printable Invoice Sheet */}
          <section className="print-container rounded-lg border border-[#e4e2dc] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e4e2dc] pb-6">
              <div>
                <p className="text-xs font-medium text-[#52525b]">
                  Tagihan Resmi · {settings.store_name}
                </p>
                <h1 className="mt-1 font-mono text-xl font-bold text-[#18181b] sm:text-2xl tabular-nums">
                  {order.invoice_number}
                </h1>
                <p className="mt-1 text-xs text-[#52525b] tabular-nums">
                  Diterbitkan: {formatDateId(order.created_at)}
                </p>
              </div>

              <div className="text-left sm:text-right space-y-1.5">
                <div
                  className={`inline-block rounded border px-2.5 py-1 text-xs font-semibold ${invBadge.tone}`}
                >
                  {invBadge.text}
                </div>
                <p className="text-[11px] font-medium text-[#52525b]">
                  Pengerjaan: {statusLabelFulfillment(order.fulfillment_status)}
                </p>
                {order.invoice_status === "unpaid" && countdownText && (
                  <p className="font-mono text-[11px] font-medium text-amber-700 tabular-nums">
                    Batas bayar: {countdownText}
                  </p>
                )}
              </div>
            </div>

            {/* Buyer Info */}
            <div className="mt-6 grid gap-4 border-b border-[#e4e2dc] pb-6 text-xs sm:grid-cols-2">
              <div>
                <p className="font-medium text-[#52525b]">Ditagihkan Kepada</p>
                <p className="mt-1 text-sm font-semibold text-[#18181b]">
                  {order.customer_name}
                </p>
                <p className="mt-0.5 font-mono text-[#52525b] tabular-nums">
                  +{order.customer_whatsapp}
                </p>
                {order.customer_email && (
                  <p className="mt-0.5 text-[#52525b]">{order.customer_email}</p>
                )}
              </div>
              <div>
                <p className="font-medium text-[#52525b]">Metode & Catatan</p>
                <p className="mt-1 font-semibold text-[#18181b]">
                  {order.payment_method === "duitku"
                    ? "Pembayaran Otomatis (Duitku)"
                    : "Transfer Manual / QRIS"}
                </p>
                <p className="mt-1 text-[#52525b]">
                  {order.customer_notes || "Tidak ada catatan tambahan."}
                </p>
              </div>
            </div>

            {/* Line Items */}
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e4e2dc] text-[#52525b]">
                    <th className="pb-2.5 font-medium">Item</th>
                    <th className="pb-2.5 text-right font-medium">Qty</th>
                    <th className="pb-2.5 text-right font-medium">Harga</th>
                    <th className="pb-2.5 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f3f2ee]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#18181b]">
                          {item.item_name}
                        </p>
                        <p className="text-[11px] text-[#52525b]">
                          {item.item_type === "goods" ? "Barang" : "Jasa"}
                        </p>
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {item.qty}
                      </td>
                      <td className="py-3 text-right font-mono tabular-nums">
                        {formatRupiah(item.unit_price)}
                      </td>
                      <td className="py-3 text-right font-mono font-semibold tabular-nums">
                        {formatRupiah(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary */}
            <div className="mt-6 space-y-2 border-t border-[#e4e2dc] pt-4 text-xs">
              <div className="flex justify-between text-[#52525b]">
                <span>Subtotal Harga Normal</span>
                <span className="font-mono tabular-nums">
                  {formatRupiah(order.subtotal_amount)}
                </span>
              </div>
              {order.item_discount_amount > 0 && (
                <div className="flex justify-between text-[#14532d]">
                  <span>Diskon Katalog</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(order.item_discount_amount)}
                  </span>
                </div>
              )}
              {order.voucher_discount_amount > 0 && (
                <div className="flex justify-between text-[#14532d]">
                  <span>Voucher ({order.voucher_code})</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(order.voucher_discount_amount)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-[#e4e2dc] pt-3 text-sm font-bold text-[#18181b]">
                <span>Total Pembayaran</span>
                <span className="font-mono text-lg tabular-nums">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>
            </div>
          </section>

          {/* Payment Actions & Proof Upload (Hidden on Print) */}
          <aside className="no-print space-y-6 lg:col-span-5">
            {/* Payment Instructions */}
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#18181b]">
                  Instruksi Pembayaran
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(String(Math.round(order.total_amount)), "total")
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532d] hover:underline cursor-pointer"
                >
                  {copiedKey === "total" ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin Total</span>
                    </>
                  )}
                </button>
              </div>

              {order.payment_method === "duitku" && order.payment_gateway_url ? (
                <div className="space-y-3 rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-4">
                  <p className="text-xs text-[#3f3f46]">
                    Lanjutkan ke halaman pembayaran otomatis Duitku untuk
                    menyelesaikan transaksi secara instan.
                  </p>
                  <a
                    href={order.payment_gateway_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534]"
                  >
                    <span>Bayar via Duitku</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ) : (
                <div className="space-y-3">
                  {settings.manual_payment_accounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="rounded-md border border-[#e4e2dc] bg-[#fafaf8] p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#18181b]">
                          {acc.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(acc.account_number, acc.id)
                          }
                          className="inline-flex items-center gap-1 rounded border border-[#d4d2cb] bg-white px-2 py-1 text-[11px] font-medium text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                        >
                          {copiedKey === acc.id ? (
                            <>
                              <Check className="h-3 w-3 text-[#14532d]" />
                              <span>Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-sm font-bold text-[#18181b] tabular-nums">
                        {acc.account_number}
                      </p>
                      <p className="text-[11px] text-[#52525b]">
                        a.n. {acc.account_holder}
                      </p>
                      {acc.instructions && (
                        <p className="mt-1.5 text-[11px] text-[#71717a]">
                          {acc.instructions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Proof Upload */}
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#18181b]">
                  Unggah Bukti Pembayaran
                </h2>
                <span className="text-xs font-medium text-[#52525b]">
                  {proofStatus}
                </span>
              </div>

              {order.payment_proof_url &&
                order.payment_proof_url !== "verified-hidden" && (
                  <div className="overflow-hidden rounded-md border border-[#e4e2dc] bg-[#fafaf8]">
                    {order.payment_proof_url.startsWith("data:application/pdf") ? (
                      <div className="p-3 text-xs text-[#18181b]">
                        Dokumen bukti bayar PDF telah terunggah (
                        {order.payment_proof_uploaded_by === "admin"
                          ? "oleh admin"
                          : "oleh pembeli"}
                        ).
                      </div>
                    ) : (
                      <img
                        src={order.payment_proof_url}
                        alt="Pratinjau bukti pembayaran"
                        referrerPolicy="no-referrer"
                        className="max-h-52 w-full object-contain bg-[#f3f2ee]"
                      />
                    )}
                    <div className="border-t border-[#e4e2dc] px-3 py-2 text-[11px] text-[#52525b]">
                      Diunggah{" "}
                      {order.payment_proof_uploaded_at
                        ? formatDateId(order.payment_proof_uploaded_at)
                        : ""}
                    </div>
                  </div>
                )}

              {!canUploadProof ? (
                <div className="space-y-2.5 rounded-md border border-[#e4e2dc] bg-[#fafaf8] p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#18181b]">
                    <ShieldCheck className="h-4 w-4 text-[#14532d]" />
                    <span>Verifikasi Akses Pemilik Tagihan</span>
                  </div>
                  <p className="text-[#52525b]">
                    Masukkan 4 digit terakhir nomor WhatsApp pembeli untuk
                    membuka unggah bukti bayar.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={4}
                      value={waLast4Input}
                      onChange={(e) =>
                        setWaLast4Input(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="4 digit akhir WA"
                      className="w-36 rounded-md border border-[#d4d2cb] bg-white px-3 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={waLast4Input.length !== 4 || verifyingWa}
                      onClick={() => fetchInvoice(waLast4Input)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                    >
                      {verifyingWa && (
                        <LoadingSpinner className="h-3 w-3" />
                      )}
                      <span>{verifyingWa ? "Cek..." : "Verifikasi"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                order.invoice_status !== "cancelled" &&
                order.invoice_status !== "expired" && (
                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-[#c7c4bb] bg-[#fafaf8] px-4 py-5 text-center hover:border-[#14532d] hover:bg-[#f3f2ee] transition-colors ${
                      uploading ? "pointer-events-none opacity-80" : ""
                    }`}
                  >
                    {uploading ? (
                      <LoadingSpinner className="h-5 w-5 text-[#14532d]" />
                    ) : (
                      <Upload className="h-5 w-5 text-[#14532d]" />
                    )}
                    <span className="mt-2 text-xs font-semibold text-[#18181b]">
                      {uploading
                        ? "Mengompres & Mengunggah..."
                        : "Pilih Foto / Screenshot Bukti Transfer"}
                    </span>
                    <span className="mt-1 text-[11px] text-[#52525b]">
                      JPG, PNG, WEBP, PDF (maks. 5 MB · kompresi otomatis)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      disabled={uploading}
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                )
              )}

              {uploadMsg && (
                <p
                  className={`rounded-md border px-3 py-2 text-xs font-medium ${
                    uploadMsg.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {uploadMsg.text}
                </p>
              )}
            </div>

            {/* WhatsApp Confirmation */}
            <div className="rounded-lg border border-[#e4e2dc] bg-white p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#18181b]">
                Konfirmasi via WhatsApp
              </h2>
              <p className="text-xs text-[#52525b]">
                Pesan otomatis ditujukan ke WhatsApp konfirmasi{" "}
                <span className="font-mono font-medium text-[#18181b]">
                  +{targetWaNumber}
                </span>
                .
              </p>

              <pre className="whitespace-pre-wrap rounded-md border border-[#e4e2dc] bg-[#fafaf8] p-3 font-sans text-[11px] leading-relaxed text-[#3f3f46]">
                {waConfirmText}
              </pre>

              <a
                href={waConfirmUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Kirim Konfirmasi ke WhatsApp Admin</span>
              </a>
            </div>
          </aside>
        </div>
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
        onSuccess={(u) => {
          setUser(u);
          fetchInvoice();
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

export default function InvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fafaf8] p-8">
          <div className="mx-auto max-w-4xl">
            <LoadingCard
              label="Memuat halaman invoice..."
              sublabel="Mohon tunggu sebentar."
            />
          </div>
        </div>
      }
    >
      <InvoicePageContent />
    </Suspense>
  );
}
