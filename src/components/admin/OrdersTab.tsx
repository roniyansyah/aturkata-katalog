"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Upload,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Pencil,
  Save,
  AlertTriangle,
  Copy,
  Check,
  Trash2,
} from "lucide-react";
import type {
  FulfillmentStatus,
  InvoiceStatus,
  Order,
} from "@/types/catalog";
import { formatDateId, formatRupiah } from "@/lib/format";
import { compressImageToDataUrl } from "@/lib/image-compress";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { LoadingSpinner } from "@/components/ui/LoadingState";
import {
  AdminPagination,
  AdminSortToolbar,
  SortableHeader,
  compareValues,
  useTablePagination,
  type SortDirection,
  type SortOption,
} from "./AdminTableControls";

type OrderSortKey =
  | "created_at"
  | "invoice_number"
  | "customer_name"
  | "total_amount"
  | "payment_method"
  | "invoice_status";

const ORDER_SORT_OPTIONS: readonly SortOption<OrderSortKey>[] = [
  { key: "created_at", label: "Tanggal Pesanan" },
  { key: "invoice_number", label: "Nomor Invoice" },
  { key: "customer_name", label: "Nama Pembeli" },
  { key: "total_amount", label: "Total Tagihan" },
  { key: "payment_method", label: "Metode Bayar" },
  { key: "invoice_status", label: "Status Invoice" },
];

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
  const [sortKey, setSortKey] = useState<OrderSortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [draftInvoiceStatus, setDraftInvoiceStatus] =
    useState<InvoiceStatus>("unpaid");
  const [draftFulfillmentStatus, setDraftFulfillmentStatus] =
    useState<FulfillmentStatus>("waiting_payment");
  const [draftNote, setDraftNote] = useState("");
  const [confirmStatusSave, setConfirmStatusSave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedInvoice, setCopiedInvoice] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listNotice, setListNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  function closeDrawer() {
    setSelectedOrder(null);
    setIsEditingStatus(false);
    setConfirmStatusSave(false);
    setConfirmDelete(false);
    setDraftNote("");
  }

  function openOrderDrawer(order: Order) {
    setSelectedOrder(order);
    setDraftInvoiceStatus(order.invoice_status);
    setDraftFulfillmentStatus(order.fulfillment_status);
    setDraftNote("");
    setIsEditingStatus(false);
    setConfirmStatusSave(false);
    setConfirmDelete(false);
    setFeedback(null);
  }

  useOverlayDismiss(Boolean(selectedOrder), closeDrawer);

  async function handleCopyInvoiceLink(order: Order) {
    const url = `${window.location.origin}/invoice/${order.invoice_number}?t=${order.access_token}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedInvoice(order.invoice_number);
    setTimeout(() => {
      setCopiedInvoice((curr) => (curr === order.invoice_number ? null : curr));
    }, 1800);
  }

  async function handleDeleteOrder(order: Order) {
    if (order.invoice_status === "paid") return;
    setDeleting(true);
    setFeedback(null);
    setListNotice(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.invoice_number)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setConfirmDelete(false);
        setFeedback({
          type: "err",
          text: data.error || "Gagal menghapus invoice.",
        });
        return;
      }

      closeDrawer();
      await onRefresh();
      setListNotice({
        type: "ok",
        text: `Invoice ${order.invoice_number} berhasil dihapus permanen.`,
      });
    } catch {
      setConfirmDelete(false);
      setFeedback({
        type: "err",
        text: "Terjadi kesalahan koneksi saat menghapus invoice.",
      });
    } finally {
      setDeleting(false);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = orders.filter((o) => {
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

    return [...matched].sort((a, b) => {
      switch (sortKey) {
        case "created_at":
          return compareValues(
            new Date(a.created_at).getTime(),
            new Date(b.created_at).getTime(),
            sortDir
          );
        case "invoice_number":
          return compareValues(a.invoice_number, b.invoice_number, sortDir);
        case "customer_name":
          return compareValues(a.customer_name, b.customer_name, sortDir);
        case "total_amount":
          return compareValues(a.total_amount, b.total_amount, sortDir);
        case "payment_method":
          return compareValues(a.payment_method, b.payment_method, sortDir);
        case "invoice_status":
          return compareValues(a.invoice_status, b.invoice_status, sortDir);
      }
    });
  }, [
    orders,
    search,
    statusFilter,
    fulfillmentFilter,
    proofFilter,
    sortKey,
    sortDir,
  ]);

  const pagination = useTablePagination(
    filtered,
    `${search}|${statusFilter}|${fulfillmentFilter}|${proofFilter}|${sortKey}|${sortDir}`
  );

  function handleSort(key: OrderSortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "created_at" || key === "total_amount" ? "desc" : "asc");
    }
  }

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
        setDraftInvoiceStatus(data.order.invoice_status);
        setDraftFulfillmentStatus(data.order.fulfillment_status);
        setDraftNote("");
        setIsEditingStatus(false);
        setConfirmStatusSave(false);
        await onRefresh();
        setFeedback({
          type: "ok",
          text: "Status pesanan berhasil diperbarui.",
        });
      } else {
        setConfirmStatusSave(false);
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
    setUploadingProof(true);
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
      setUploadingProof(false);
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

      {listNotice && (
        <p
          className={`rounded-md border px-3 py-2 text-xs font-medium ${
            listNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {listNotice.text}
        </p>
      )}

      <AdminSortToolbar
        options={ORDER_SORT_OPTIONS}
        sortKey={sortKey}
        direction={sortDir}
        onSortKeyChange={(key) => {
          setSortKey(key);
          setSortDir(
            key === "created_at" || key === "total_amount" ? "desc" : "asc"
          );
        }}
        onToggleDirection={() =>
          setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
        }
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageSizeChange={pagination.setPageSize}
        labelPrefix="pesanan"
      />

      {/* Orders Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {pagination.pagedItems.length === 0 ? (
          <div className="rounded-lg border border-[#e4e2dc] bg-white px-4 py-10 text-center text-xs text-[#52525b]">
            Tidak ada pesanan yang cocok dengan filter saat ini.
          </div>
        ) : (
          pagination.pagedItems.map((order) => (
            <article
              key={order.id}
              className="rounded-lg border border-[#e4e2dc] bg-white p-4 space-y-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono font-bold text-[#18181b] tabular-nums">
                    {order.invoice_number}
                  </p>
                  <p className="text-[11px] text-[#52525b] tabular-nums">
                    {formatDateId(order.created_at)}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-sm font-bold text-[#18181b] tabular-nums">
                  {formatRupiah(order.total_amount)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-md border border-[#f3f2ee] bg-[#fafaf8] p-2.5 text-[11px]">
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Pembeli
                  </span>
                  <span className="font-semibold text-[#18181b]">
                    {order.customer_name}
                  </span>
                  <span className="block font-mono text-[#52525b] tabular-nums">
                    +{order.customer_whatsapp}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Status & Bukti
                  </span>
                  <span className="font-semibold uppercase text-[#18181b]">
                    {order.invoice_status}
                  </span>
                  <span className="block text-[#52525b]">
                    {order.fulfillment_status}
                  </span>
                  <span className="block capitalize text-[#52525b]">
                    {order.payment_method} ·{" "}
                    {order.payment_proof_url ? "Ada bukti" : "Belum ada bukti"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyInvoiceLink(order)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                >
                  {copiedInvoice === order.invoice_number ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#14532d]" />
                      <span className="text-[#14532d]">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openOrderDrawer(order)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Kelola</span>
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Orders Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]">
              <SortableHeader
                label="Invoice & Tanggal"
                sortKey="created_at"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Pembeli"
                sortKey="customer_name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Total"
                sortKey="total_amount"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableHeader
                label="Metode & Bukti"
                sortKey="payment_method"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Status"
                sortKey="invoice_status"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f2ee]">
            {pagination.pagedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-xs text-[#52525b]"
                >
                  Tidak ada pesanan yang cocok dengan filter saat ini.
                </td>
              </tr>
            ) : (
              pagination.pagedItems.map((order) => (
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
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyInvoiceLink(order)}
                        title="Salin link invoice"
                        className="inline-flex items-center gap-1 rounded border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1.5 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer whitespace-nowrap"
                      >
                        {copiedInvoice === order.invoice_number ? (
                          <>
                            <Check className="h-3 w-3 text-[#14532d]" />
                            <span className="text-[#14532d]">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            <span>Salin Link</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openOrderDrawer(order)}
                        className="inline-flex items-center gap-1 rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        <span>Kelola</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminPagination
        currentPage={pagination.currentPage}
        totalPages={pagination.totalPages}
        totalItems={pagination.totalItems}
        startIndex={pagination.startIndex}
        endIndex={pagination.endIndex}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
        itemLabel="pesanan"
      />

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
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
                onClick={closeDrawer}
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-[#18181b]">
                    Bukti Pembayaran
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopyInvoiceLink(selectedOrder)}
                      className="inline-flex items-center gap-1 rounded border border-[#d4d2cb] bg-[#fafaf8] px-2.5 py-1 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                    >
                      {copiedInvoice === selectedOrder.invoice_number ? (
                        <>
                          <Check className="h-3 w-3 text-[#14532d]" />
                          <span className="text-[#14532d]">Link Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Salin Link</span>
                        </>
                      )}
                    </button>
                    <Link
                      href={`/invoice/${selectedOrder.invoice_number}?t=${selectedOrder.access_token}`}
                      target="_blank"
                      className="font-semibold text-[#14532d] hover:underline"
                    >
                      Lihat Halaman Invoice
                    </Link>
                  </div>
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

                <label
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-semibold text-[#18181b] hover:bg-[#f3f2ee] ${
                    uploadingProof ? "pointer-events-none opacity-70" : ""
                  }`}
                >
                  {uploadingProof ? (
                    <LoadingSpinner className="h-3.5 w-3.5 text-[#14532d]" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-[#14532d]" />
                  )}
                  <span>
                    {uploadingProof
                      ? "Mengunggah bukti..."
                      : "Unggah Bukti Bayar (Sisi Admin)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={uploadingProof || busy}
                    onChange={(e) =>
                      handleAdminProofUpload(selectedOrder.invoice_number, e)
                    }
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Status Controls (Edit -> Save -> Confirmation Warning) */}
              <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-semibold text-[#18181b]">
                    Verifikasi & Status Pengerjaan
                  </p>
                  {!isEditingStatus ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftInvoiceStatus(selectedOrder.invoice_status);
                        setDraftFulfillmentStatus(
                          selectedOrder.fulfillment_status
                        );
                        setDraftNote("");
                        setConfirmStatusSave(false);
                        setIsEditingStatus(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit Status</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setDraftInvoiceStatus(selectedOrder.invoice_status);
                        setDraftFulfillmentStatus(
                          selectedOrder.fulfillment_status
                        );
                        setDraftNote("");
                        setConfirmStatusSave(false);
                        setIsEditingStatus(false);
                      }}
                      className="rounded-md border border-[#d4d2cb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#52525b] hover:bg-[#f3f2ee] disabled:opacity-50 cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>

                {!isEditingStatus ? (
                  <div className="grid gap-3 rounded-md border border-[#f3f2ee] bg-[#fafaf8] p-3 sm:grid-cols-2">
                    <div>
                      <span className="block text-[10px] font-medium text-[#52525b]">
                        Status Invoice
                      </span>
                      <span className="mt-0.5 block font-semibold uppercase text-[#18181b]">
                        {selectedOrder.invoice_status}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] font-medium text-[#52525b]">
                        Status Pengerjaan
                      </span>
                      <span className="mt-0.5 block font-semibold text-[#18181b]">
                        {selectedOrder.fulfillment_status}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Quick preset helpers inside edit mode (draft only) */}
                    <div className="flex flex-wrap gap-2">
                      {selectedOrder.invoice_status !== "paid" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setDraftInvoiceStatus("paid");
                            if (!draftNote.trim()) {
                              setDraftNote("Ditandai lunas oleh admin.");
                            }
                            setConfirmStatusSave(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Pilih Lunas (Paid)</span>
                        </button>
                      )}
                      {selectedOrder.invoice_status === "unpaid" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setDraftInvoiceStatus("cancelled");
                            if (!draftNote.trim()) {
                              setDraftNote(
                                "Pesanan dibatalkan oleh admin (stok dikembalikan)."
                              );
                            }
                            setConfirmStatusSave(false);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Pilih Batalkan</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-medium text-[#52525b]">
                          Status Invoice
                        </label>
                        <select
                          disabled={busy}
                          value={draftInvoiceStatus}
                          onChange={(e) => {
                            setDraftInvoiceStatus(
                              e.target.value as InvoiceStatus
                            );
                            setConfirmStatusSave(false);
                          }}
                          className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs font-semibold"
                        >
                          <option value="unpaid">unpaid — Belum Bayar</option>
                          <option value="paid">paid — Lunas</option>
                          <option value="cancelled">
                            cancelled — Dibatalkan
                          </option>
                          <option value="expired">expired — Kedaluwarsa</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-medium text-[#52525b]">
                          Status Pengerjaan (Fulfillment)
                        </label>
                        <select
                          disabled={busy}
                          value={draftFulfillmentStatus}
                          onChange={(e) => {
                            setDraftFulfillmentStatus(
                              e.target.value as FulfillmentStatus
                            );
                            setConfirmStatusSave(false);
                          }}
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

                    <div>
                      <label className="block font-medium text-[#52525b]">
                        Catatan Audit Trail (Opsional)
                      </label>
                      <input
                        type="text"
                        disabled={busy}
                        value={draftNote}
                        onChange={(e) => {
                          setDraftNote(e.target.value);
                          setConfirmStatusSave(false);
                        }}
                        placeholder="Alasan atau catatan perubahan status..."
                        className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-xs"
                      />
                    </div>

                    {confirmStatusSave ? (
                      <div
                        role="alert"
                        className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2.5 text-amber-950"
                      >
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <div className="text-[11px] leading-relaxed">
                            <p className="font-semibold">
                              Konfirmasi Perubahan Status Pesanan
                            </p>
                            <p className="mt-0.5 text-amber-900">
                              Invoice:{" "}
                              <strong className="uppercase">
                                {selectedOrder.invoice_status}
                              </strong>{" "}
                              →{" "}
                              <strong className="uppercase">
                                {draftInvoiceStatus}
                              </strong>
                              {" · "}Pengerjaan:{" "}
                              <strong>{selectedOrder.fulfillment_status}</strong>{" "}
                              → <strong>{draftFulfillmentStatus}</strong>
                            </p>
                            {selectedOrder.invoice_status === "unpaid" &&
                              (draftInvoiceStatus === "cancelled" ||
                                draftInvoiceStatus === "expired") && (
                                <p className="mt-1 font-semibold text-red-800">
                                  Peringatan: Membatalkan/mengkedaluwarsakan
                                  pesanan unpaid akan mengembalikan stok barang
                                  dan kuota voucher.
                                </p>
                              )}
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmStatusSave(false)}
                            className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                          >
                            Kembali
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              patchOrder(selectedOrder.invoice_number, {
                                invoice_status: draftInvoiceStatus,
                                fulfillment_status: draftFulfillmentStatus,
                                note: draftNote.trim() || undefined,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                          >
                            {busy ? (
                              <LoadingSpinner className="h-3 w-3" />
                            ) : (
                              <Save className="h-3 w-3" />
                            )}
                            <span>
                              {busy ? "Menyimpan..." : "Ya, Simpan Perubahan"}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={
                            busy ||
                            (draftInvoiceStatus ===
                              selectedOrder.invoice_status &&
                              draftFulfillmentStatus ===
                                selectedOrder.fulfillment_status &&
                              !draftNote.trim())
                          }
                          onClick={() => setConfirmStatusSave(true)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-45 cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          <span>Simpan Perubahan</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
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

              {/* Danger Zone: Delete Invoice (Only unpaid / cancelled / expired) */}
              <div className="rounded-md border border-[#e4e2dc] bg-white p-4 space-y-3">
                <p className="font-display text-sm font-semibold text-[#18181b]">
                  Hapus Invoice
                </p>

                {selectedOrder.invoice_status === "paid" ? (
                  <p className="text-[11px] leading-relaxed text-[#52525b]">
                    Invoice berstatus <strong className="uppercase">paid</strong>{" "}
                    (lunas) tidak dapat dihapus untuk menjaga keutuhan riwayat
                    dan laporan keuangan.
                  </p>
                ) : confirmDelete ? (
                  <div
                    role="alert"
                    className="rounded-md border border-red-300 bg-red-50 p-3 space-y-2.5 text-red-950"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                      <div className="text-[11px] leading-relaxed">
                        <p className="font-semibold">
                          Hapus Invoice Secara Permanen?
                        </p>
                        <p className="mt-0.5 text-red-900">
                          Invoice{" "}
                          <strong className="font-mono">
                            {selectedOrder.invoice_number}
                          </strong>{" "}
                          beserta rincian item, log, dan bukti bayar akan
                          dihapus permanen dan tidak bisa dikembalikan.
                          {selectedOrder.invoice_status === "unpaid" &&
                            " Stok barang dan kuota voucher akan dikembalikan otomatis."}
                        </p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-950 hover:bg-red-100 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => handleDeleteOrder(selectedOrder)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                      >
                        {deleting ? (
                          <LoadingSpinner className="h-3 w-3" />
                        ) : (
                          <Trash2 className="h-3 w-3" />
                        )}
                        <span>
                          {deleting ? "Menghapus..." : "Ya, Hapus Permanen"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[11px] text-[#52525b]">
                      Hanya tersedia untuk status{" "}
                      <span className="font-mono">unpaid</span>,{" "}
                      <span className="font-mono">cancelled</span>, atau{" "}
                      <span className="font-mono">expired</span>.
                    </p>
                    <button
                      type="button"
                      disabled={busy || uploadingProof}
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus Invoice</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
