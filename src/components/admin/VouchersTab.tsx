"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X, AlertTriangle, Save } from "lucide-react";
import type {
  CatalogItem,
  DiscountType,
  Voucher,
  VoucherScope,
} from "@/types/catalog";
import { formatDateId, formatRupiah, getScopeLabel } from "@/lib/format";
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

type VoucherSortKey =
  | "created_at"
  | "code"
  | "discount_value"
  | "voucher_scope"
  | "min_order_amount"
  | "used_count"
  | "is_active";

const VOUCHER_SORT_OPTIONS: readonly SortOption<VoucherSortKey>[] = [
  { key: "created_at", label: "Terbaru Dibuat" },
  { key: "code", label: "Kode Voucher" },
  { key: "discount_value", label: "Nilai Diskon" },
  { key: "voucher_scope", label: "Cakupan Target" },
  { key: "min_order_amount", label: "Min. Belanja" },
  { key: "used_count", label: "Kuota Terpakai" },
  { key: "is_active", label: "Status Aktif" },
];

interface VouchersTabProps {
  vouchers: Voucher[];
  items: CatalogItem[];
  onRefresh: () => Promise<void>;
}

const EMPTY_VOUCHER = {
  id: "",
  code: "",
  discount_type: "percentage" as DiscountType,
  discount_value: 10,
  voucher_scope: "all" as VoucherScope,
  applicable_item_ids: [] as string[],
  min_order_amount: 0,
  usage_limit: 50,
  expires_at: "",
  is_active: true,
};

export function VouchersTab({
  vouchers,
  items,
  onRefresh,
}: VouchersTabProps) {
  const [sortKey, setSortKey] = useState<VoucherSortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_VOUCHER);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);

  useOverlayDismiss(modalOpen, () => {
    setModalOpen(false);
    setConfirmSave(false);
  });

  const sortedVouchers = useMemo(() => {
    return [...vouchers].sort((a, b) => {
      switch (sortKey) {
        case "created_at":
          return compareValues(
            new Date(a.created_at).getTime(),
            new Date(b.created_at).getTime(),
            sortDir
          );
        case "code":
          return compareValues(a.code, b.code, sortDir);
        case "discount_value":
          return compareValues(a.discount_value, b.discount_value, sortDir);
        case "voucher_scope":
          return compareValues(
            getScopeLabel(a.voucher_scope),
            getScopeLabel(b.voucher_scope),
            sortDir
          );
        case "min_order_amount":
          return compareValues(a.min_order_amount, b.min_order_amount, sortDir);
        case "used_count":
          return compareValues(a.used_count, b.used_count, sortDir);
        case "is_active":
          return compareValues(a.is_active, b.is_active, sortDir);
      }
    });
  }, [vouchers, sortKey, sortDir]);

  const pagination = useTablePagination(
    sortedVouchers,
    `${sortKey}|${sortDir}`
  );

  function handleSort(key: VoucherSortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "created_at" ||
          key === "discount_value" ||
          key === "used_count" ||
          key === "is_active"
          ? "desc"
          : "asc"
      );
    }
  }

  function openCreate() {
    setForm(EMPTY_VOUCHER);
    setConfirmSave(false);
    setModalOpen(true);
  }

  function openEdit(v: Voucher) {
    setForm({
      id: v.id,
      code: v.code,
      discount_type: v.discount_type,
      discount_value: v.discount_value,
      voucher_scope: v.voucher_scope,
      applicable_item_ids: v.applicable_item_ids || [],
      min_order_amount: v.min_order_amount,
      usage_limit: v.usage_limit ?? 100,
      expires_at: v.expires_at ? v.expires_at.slice(0, 10) : "",
      is_active: v.is_active,
    });
    setConfirmSave(false);
    setModalOpen(true);
  }

  function toggleSpecificItem(itemId: string) {
    setForm((prev) => {
      const exists = prev.applicable_item_ids.includes(itemId);
      return {
        ...prev,
        applicable_item_ids: exists
          ? prev.applicable_item_ids.filter((id) => id !== itemId)
          : [...prev.applicable_item_ids, itemId],
      };
    });
  }

  async function executeSave() {
    setSaving(true);
    setNotice(null);
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/vouchers", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          id: form.id || undefined,
          applicable_item_ids:
            form.voucher_scope === "specific_items"
              ? form.applicable_item_ids
              : [],
          expires_at: form.expires_at
            ? new Date(`${form.expires_at}T23:59:59Z`).toISOString()
            : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await onRefresh();
        setConfirmSave(false);
        setModalOpen(false);
        setNotice({
          type: "ok",
          text: form.id
            ? "Voucher berhasil diperbarui di Supabase."
            : "Voucher baru berhasil dibuat di Supabase.",
        });
      } else {
        setConfirmSave(false);
        setNotice({
          type: "err",
          text: data.error || "Gagal menyimpan voucher.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (form.id && !confirmSave) {
      setConfirmSave(true);
      return;
    }
    void executeSave();
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/vouchers?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      setPendingDeleteId(null);
      if (res.ok) {
        await onRefresh();
        setNotice({
          type: "ok",
          text: "Voucher berhasil dihapus dari Supabase.",
        });
      } else {
        setNotice({
          type: "err",
          text: data.error || "Gagal menghapus voucher.",
        });
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-[#52525b]">
          Atur voucher diskon umum maupun voucher bertarget khusus Barang,
          Jasa, atau Item Tertentu.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Buat Voucher</span>
        </button>
      </div>

      {notice && (
        <p
          className={`rounded-md border px-3 py-2 text-xs font-medium ${
            notice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      <AdminSortToolbar
        options={VOUCHER_SORT_OPTIONS}
        sortKey={sortKey}
        direction={sortDir}
        onSortKeyChange={(key) => {
          setSortKey(key);
          setSortDir(
            key === "created_at" ||
              key === "discount_value" ||
              key === "used_count" ||
              key === "is_active"
              ? "desc"
              : "asc"
          );
        }}
        onToggleDirection={() =>
          setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
        }
        totalItems={pagination.totalItems}
        pageSize={pagination.pageSize}
        onPageSizeChange={pagination.setPageSize}
        labelPrefix="voucher"
      />

      {/* Vouchers Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {pagination.pagedItems.length === 0 ? (
          <div className="rounded-lg border border-[#e4e2dc] bg-white px-4 py-10 text-center text-xs text-[#52525b]">
            Belum ada voucher promo.
          </div>
        ) : (
          pagination.pagedItems.map((v) => (
            <article
              key={v.id}
              className="rounded-lg border border-[#e4e2dc] bg-white p-4 space-y-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold text-[#18181b]">
                    {v.code}
                  </p>
                  <p className="text-[11px] text-[#52525b]">
                    {getScopeLabel(v.voucher_scope)}
                    {v.voucher_scope === "specific_items"
                      ? ` (${v.applicable_item_ids.length} item)`
                      : ""}
                  </p>
                </div>
                <span
                  className={`shrink-0 font-semibold ${
                    v.is_active ? "text-[#14532d]" : "text-[#71717a]"
                  }`}
                >
                  {v.is_active ? "Aktif" : "Nonaktif"}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-md border border-[#f3f2ee] bg-[#fafaf8] p-2.5 text-[11px]">
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Diskon
                  </span>
                  <span className="font-mono font-semibold text-[#18181b] tabular-nums">
                    {v.discount_type === "percentage"
                      ? `${v.discount_value}%`
                      : formatRupiah(v.discount_value)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Min. Belanja
                  </span>
                  <span className="font-mono text-[#18181b] tabular-nums">
                    {formatRupiah(v.min_order_amount)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-[#52525b]">
                    Kuota
                  </span>
                  <span className="font-mono text-[#18181b] tabular-nums">
                    {v.used_count} / {v.usage_limit ?? "∞"}
                  </span>
                </div>
              </div>

              {v.expires_at && (
                <p className="text-[11px] text-[#52525b] tabular-nums">
                  Kedaluwarsa: {formatDateId(v.expires_at)}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(v)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-[11px] font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit Voucher</span>
                </button>
                {pendingDeleteId === v.id ? (
                  <>
                    <button
                      type="button"
                      disabled={deletingId === v.id}
                      onClick={() => handleDelete(v.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                    >
                      {deletingId === v.id && (
                        <LoadingSpinner className="h-3 w-3" />
                      )}
                      <span>{deletingId === v.id ? "Menghapus..." : "Hapus"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="rounded-md border border-[#d4d2cb] bg-white px-2.5 py-2 text-[11px] text-[#52525b] cursor-pointer"
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(v.id)}
                    aria-label="Hapus voucher"
                    className="rounded-md border border-[#d4d2cb] bg-white p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {/* Vouchers Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]">
              <SortableHeader
                label="Kode"
                sortKey="code"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Diskon"
                sortKey="discount_value"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Cakupan Target"
                sortKey="voucher_scope"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Min. Belanja"
                sortKey="min_order_amount"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableHeader
                label="Kuota"
                sortKey="used_count"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableHeader
                label="Status"
                sortKey="is_active"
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
                  colSpan={7}
                  className="px-4 py-10 text-center text-xs text-[#52525b]"
                >
                  Belum ada voucher promo.
                </td>
              </tr>
            ) : (
              pagination.pagedItems.map((v) => (
              <tr key={v.id} className="hover:bg-[#fafaf8]">
                <td className="px-4 py-3 font-mono font-bold text-[#18181b]">
                  {v.code}
                </td>
                <td className="px-4 py-3 font-mono tabular-nums">
                  {v.discount_type === "percentage"
                    ? `${v.discount_value}%`
                    : formatRupiah(v.discount_value)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#18181b]">
                    {getScopeLabel(v.voucher_scope)}
                  </p>
                  {v.voucher_scope === "specific_items" && (
                    <p className="text-[11px] text-[#52525b]">
                      {v.applicable_item_ids.length} item dipilih
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {formatRupiah(v.min_order_amount)}
                </td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {v.used_count} / {v.usage_limit ?? "∞"}
                </td>
                <td className="px-4 py-3">
                  <p
                    className={`font-semibold ${
                      v.is_active ? "text-[#14532d]" : "text-[#71717a]"
                    }`}
                  >
                    {v.is_active ? "Aktif" : "Nonaktif"}
                  </p>
                  {v.expires_at && (
                    <p className="text-[11px] text-[#52525b] tabular-nums">
                      s.d. {formatDateId(v.expires_at)}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(v)}
                      aria-label="Edit voucher"
                      className="rounded border border-[#d4d2cb] bg-white p-1.5 text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {pendingDeleteId === v.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === v.id}
                          onClick={() => handleDelete(v.id)}
                          className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                          {deletingId === v.id && (
                            <LoadingSpinner className="h-3 w-3" />
                          )}
                          <span>{deletingId === v.id ? "..." : "Hapus"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="rounded border border-[#d4d2cb] bg-white px-2 py-1 text-[11px] font-medium text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(v.id)}
                        aria-label="Hapus voucher"
                        className="rounded border border-[#d4d2cb] bg-white p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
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
        itemLabel="voucher"
      />

      {/* Create / Edit Voucher Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-[#e4e2dc] bg-[#fafaf8] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e4e2dc] pb-3">
              <h3 className="font-display text-base font-semibold text-[#18181b]">
                {form.id ? "Edit Voucher" : "Buat Voucher Promo"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-[#52525b] hover:bg-[#f3f2ee] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Kode Voucher
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                      })
                    }
                    placeholder="JASA25"
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Tipe Diskon
                  </label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discount_type: e.target.value as DiscountType,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  >
                    <option value="percentage">Persentase (%)</option>
                    <option value="fixed">Nominal Tetap (Rp)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Nilai Diskon
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.discount_value}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discount_value: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Cakupan Target Voucher
                </label>
                <select
                  value={form.voucher_scope}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      voucher_scope: e.target.value as VoucherScope,
                    })
                  }
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-medium"
                >
                  <option value="all">Semua Item (all)</option>
                  <option value="goods">Khusus Barang saja (goods)</option>
                  <option value="service">Khusus Jasa saja (service)</option>
                  <option value="specific_items">
                    Item Tertentu saja (specific_items)
                  </option>
                </select>
              </div>

              {form.voucher_scope === "specific_items" && (
                <div className="rounded-md border border-[#e4e2dc] bg-white p-3">
                  <p className="mb-2 font-medium text-[#18181b]">
                    Pilih Item yang Memenuhi Syarat:
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto">
                    {items.map((it) => (
                      <label
                        key={it.id}
                        className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 hover:bg-[#fafaf8]"
                      >
                        <input
                          type="checkbox"
                          checked={form.applicable_item_ids.includes(it.id)}
                          onChange={() => toggleSpecificItem(it.id)}
                          className="accent-[#14532d]"
                        />
                        <span className="flex-1 truncate">{it.name}</span>
                        <span className="text-[11px] text-[#52525b]">
                          {it.item_type === "goods" ? "Barang" : "Jasa"}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Minimal Belanja (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.min_order_amount}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        min_order_amount: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Kuota Pemakaian
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.usage_limit}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        usage_limit: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Tanggal Kedaluwarsa
                  </label>
                  <input
                    type="date"
                    value={form.expires_at}
                    onChange={(e) =>
                      setForm({ ...form, expires_at: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="accent-[#14532d]"
                />
                <span>Voucher aktif dan dapat digunakan</span>
              </label>

              {confirmSave && form.id && (
                <div
                  role="alert"
                  className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-2.5 text-amber-950"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div className="text-[11px] leading-relaxed">
                      <p className="font-semibold">
                        Konfirmasi Perubahan Voucher
                      </p>
                      <p className="mt-0.5 text-amber-900">
                        Perubahan pada kode promo{" "}
                        <strong className="font-mono">{form.code}</strong> akan
                        langsung berlaku untuk perhitungan diskon di checkout.
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setConfirmSave(false)}
                      className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={executeSave}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                    >
                      {saving ? (
                        <LoadingSpinner className="h-3 w-3" />
                      ) : (
                        <Save className="h-3 w-3" />
                      )}
                      <span>
                        {saving ? "Menyimpan..." : "Ya, Simpan Perubahan"}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {!confirmSave && (
                <div className="flex justify-end gap-2 border-t border-[#e4e2dc] pt-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                    className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
                  >
                    {saving ? (
                      <LoadingSpinner className="h-3.5 w-3.5" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {saving
                        ? "Menyimpan..."
                        : form.id
                        ? "Simpan Perubahan"
                        : "Simpan Voucher"}
                    </span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
