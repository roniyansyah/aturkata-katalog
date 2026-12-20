"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Upload, CheckCircle2, XCircle, Eye, X } from "lucide-react";
import type {
  FulfillmentStatus,
  InvoiceStatus,
  Order,
} from "@/types/catalog";
import { formatDateId, formatRupiah } from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";

interface OrdersTabProps {
  orders: Order[];
  onRefresh: () => Promise<void>;
}

export function OrdersTab({ orders, onRefresh }: OrdersTabProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | InvoiceStatus>("all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<
    "all" | FulfillmentStatus
  >("all");
  const [proofFilter, setProofFilter] = useState<"all" | "has" | "none">("all");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.invoice_status !== statusFilter)
        return false;
      if (
        fulfillmentFilter !== "all" &&
        o.fulfillment_status !== fulfillmentFilter
      )
        return false;
      if (proofFilter === "has" && !o.payment_proof_url) return false;
      if (proofFilter === "none" && o.payment_proof_url) return false;
      if (q) {
        const hay = `${o.invoice_number} ${o.customer_name} ${o.customer_whatsapp}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, fulfillmentFilter, proofFilter]);

  async function patchOrder(
    invoiceNumber: string,
    payload: {
      invoice_status?: InvoiceStatus;
      fulfillment_status?: FulfillmentStatus;
      note?: string;
    }
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${invoiceNumber}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setSelectedOrder(data.order);
        await onRefresh();
        setFeedback({
          type: "ok",
          text: "Status pesanan berhasil diperbarui.",
        });
      } else {
        setFeedback({
          type: "err",
          text: data.error || "Gagal memperbarui pesanan.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAdminProofUpload(
    invoiceNumber: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1280, 0.8);
      const res = await fetch(`/api/orders/${invoiceNumber}/proof`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataUrl: compressed.dataUrl,
          mimeType: compressed.mimeType,
          sizeBytes: compressed.sizeBytes,
        }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setSelectedOrder(data.order);
        await onRefresh();
        setFeedback({
          type: "ok",
          text: "Bukti bayar berhasil diunggah oleh admin.",
        });
      } else {
        setFeedback({
          type: "err",
          text: data.error || "Gagal mengunggah bukti.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="grid gap-3 rounded-lg border border-[#e4e2dc] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71717a]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari invoice, nama, WA..."
            className="w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] py-1.5 pl-8 pr-3 text-xs focus:border-[#14532d] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | InvoiceStatus)
          }
          className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5 text-xs"
        >
          <option value="all">Semua Status Invoice</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
        </select>

        <select
          value={fulfillmentFilter}
          onChange={(e) =>
            setFulfillmentFilter(e.target.value as "all" | FulfillmentStatus)
          }
          className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5 text-xs"
        >
          <option value="all">Semua Status Pengerjaan</option>
          <option value="waiting_payment">Waiting Payment</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <select
          value={proofFilter}
          onChange={(e) =>
            setProofFilter(e.target.value as "all" | "has" | "none")
          }
          className="rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5 text-xs"
        >
          <option value="all">Semua Status Bukti</option>
          <option value="has">Ada Bukti Bayar</option>
          <option value="none">Belum Ada Bukti</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]">
              <th className="px-4 py-3 font-medium">Invoice & Tanggal</th>
              <th className="px-4 py-3 font-medium">Pembeli</th>
              <th className="px-4 py-3 text-right font-medium">Total</th>
              <th className="px-4 py-3 font-medium">Metode & Bukti</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f2ee]">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-xs text-[#52525b]"
                >
                  Tidak ada pesanan yang cocok dengan filter saat ini.
                </td>
              </tr>
            ) : (
              filtered.map((order) => (
                <tr key={order.id} className="hover:bg-[#fafaf8]">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-[#18181b] tabular-nums">
                      {order.invoice_number}
                    </p>
                    <p className="text-[11px] text-[#52525b] tabular-nums">
                      {formatDateId(order.created_at)}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#18181b]">
                      {order.customer_name}
                    </p>
                    <p className="font-mono text-[11px] text-[#52525b] tabular-nums">
                      +{order.customer_whatsapp}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#18181b] tabular-nums">
                    {formatRupiah(order.total_amount)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium capitalize text-[#18181b]">
                      {order.payment_method}
                    </p>
                    <p className="text-[11px] text-[#52525b]">
                      {order.payment_proof_url
                        ? `Bukti (${order.payment_proof_uploaded_by || "user"})`
                        : "Belum ada bukti"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold uppercase text-[#18181b]">
                      {order.invoice_status}
                    </p>
                    <p className="text-[11px] text-[#52525b]">
                      {order.fulfillment_status}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrder(order);
                        setFeedback(null);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Kelola</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-[#e4e2dc] bg-[#fafaf8] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e4e2dc] px-6 py-4">
              <div>
                <p className="font-mono text-sm font-bold text-[#18181b] tabular-nums">
                  {selectedOrder.invoice_number}
                </p>
                <p className="text-xs text-[#52525b]">
                  {selectedOrder.customer_name} · +
                  {selectedOrder.customer_whatsapp}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
              {feedback && (
                <p
                  className={`rounded-md border px-3 py-2 font-medium ${
                    feedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              {/* Items */}
              <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-2">
                <p className="font-display text-sm font-semibold text-[#18181b]">
                  Rincian Item
                </p>
                {selectedOrder.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex justify-between border-t border-[#f3f2ee] pt-2"
                  >
                    <span>
                      {it.item_name} × {it.qty} ({it.item_type})
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatRupiah(it.line_total)}
                    </span>
                  </div>
                ))}
                {selectedOrder.voucher_code && (
                  <div className="flex justify-between border-t border-[#f3f2ee] pt-2 text-[#14532d]">
                    <span>Voucher {selectedOrder.voucher_code}</span>
                    <span className="font-mono tabular-nums">
                      -{formatRupiah(selectedOrder.voucher_discount_amount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#e4e2dc] pt-2 text-sm font-bold">
                  <span>Total Bayar</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(selectedOrder.total_amount)}
                  </span>
                </div>
                {selectedOrder.customer_notes && (
                  <p className="mt-2 border-t border-[#f3f2ee] pt-2 text-[#52525b]">
                    Catatan pembeli: {selectedOrder.customer_notes}
                  </p>
                )}
              </div>

              {/* Proof Preview + Admin Upload */}
              <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-display text-sm font-semibold text-[#18181b]">
                    Bukti Pembayaran
                  </p>
                  <Link
                    href={`/invoice/${selectedOrder.invoice_number}?t=${selectedOrder.access_token}`}
                    target="_blank"
                    className="font-semibold text-[#14532d] hover:underline"
                  >
                    Lihat Halaman Invoice
                  </Link>
                </div>

                {selectedOrder.payment_proof_url ? (
                  <div className="overflow-hidden rounded border border-[#e4e2dc] bg-[#fafaf8]">
                    {selectedOrder.payment_proof_url.startsWith(
                      "data:application/pdf"
                    ) ? (
                      <p className="p-3">Dokumen PDF bukti pembayaran</p>
                    ) : (
                      <img
                        src={selectedOrder.payment_proof_url}
                        alt="Bukti bayar"
                        referrerPolicy="no-referrer"
                        className="max-h-56 w-full object-contain"
                      />
                    )}
                    <p className="border-t border-[#e4e2dc] px-3 py-1.5 text-[11px] text-[#52525b]">
                      Diunggah oleh:{" "}
                      <strong>
                        {selectedOrder.payment_proof_uploaded_by || "customer"}
                      </strong>
                    </p>
                  </div>
                ) : (
                  <p className="text-[#52525b]">
                    Belum ada bukti pembayaran diunggah.
                  </p>
                )}

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-semibold text-[#18181b] hover:bg-[#f3f2ee]">
                  <Upload className="h-3.5 w-3.5 text-[#14532d]" />
                  <span>
                    {busy
                      ? "Mengunggah..."
                      : "Unggah Bukti Bayar (Sisi Admin)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={busy}
                    onChange={(e) =>
                      handleAdminProofUpload(selectedOrder.invoice_number, e)
                    }
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Status Controls */}
              <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-4">
                <p className="font-display text-sm font-semibold text-[#18181b]">
                  Verifikasi & Status Pengerjaan
                </p>

                <div className="flex flex-wrap gap-2">
                  {selectedOrder.invoice_status !== "paid" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        patchOrder(selectedOrder.invoice_number, {
                          invoice_status: "paid",
                          note: "Ditandai lunas oleh admin.",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Tandai Lunas (Paid)</span>
                    </button>
                  )}

                  {selectedOrder.invoice_status === "unpaid" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        patchOrder(selectedOrder.invoice_number, {
                          invoice_status: "cancelled",
                          note: "Pesanan dibatalkan oleh admin (stok dikembalikan).",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Batalkan Pesanan</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="block font-medium text-[#52525b]">
                    Status Pengerjaan (Fulfillment)
                  </label>
                  <select
                    disabled={busy}
                    value={selectedOrder.fulfillment_status}
                    onChange={(e) =>
                      patchOrder(selectedOrder.invoice_number, {
                        fulfillment_status: e.target.value as FulfillmentStatus,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="waiting_payment">
                      waiting_payment — Menunggu Pembayaran
                    </option>
                    <option value="in_progress">
                      in_progress — Sedang Diproses
                    </option>
                    <option value="completed">completed — Selesai</option>
                  </select>
                </div>
              </div>

              {/* Audit Logs */}
              {selectedOrder.logs && selectedOrder.logs.length > 0 && (
                <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-2">
                  <p className="font-display text-sm font-semibold text-[#18181b]">
                    Audit Trail Pembayaran
                  </p>
                  <div className="space-y-2 pt-1">
                    {selectedOrder.logs.map((log) => (
                      <div
                        key={log.id}
                        className="border-t border-[#f3f2ee] pt-2 text-[11px]"
                      >
                        <div className="flex justify-between text-[#52525b]">
                          <span className="font-mono font-medium text-[#18181b]">
                            {log.event_type} ({log.actor})
                          </span>
                          <span className="tabular-nums">
                            {formatDateId(log.created_at)}
                          </span>
                        </div>
                        {log.note && (
                          <p className="mt-0.5 text-[#52525b]">{log.note}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
