"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import type {
  CatalogItem,
  DiscountType,
  Voucher,
  VoucherScope,
} from "@/types/catalog";
import { formatDateId, formatRupiah, getScopeLabel } from "@/lib/format";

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
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_VOUCHER);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  function openCreate() {
    setForm(EMPTY_VOUCHER);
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

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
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
        setModalOpen(false);
        setNotice({
          type: "ok",
          text: form.id
            ? "Voucher berhasil diperbarui di Supabase."
            : "Voucher baru berhasil dibuat di Supabase.",
        });
      } else {
        setNotice({
          type: "err",
          text: data.error || "Gagal menyimpan voucher.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setNotice(null);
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

      <div className="overflow-x-auto rounded-lg border border-[#e4e2dc] bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#e4e2dc] bg-[#f3f2ee] text-[#52525b]">
              <th className="px-4 py-3 font-medium">Kode</th>
              <th className="px-4 py-3 font-medium">Diskon</th>
              <th className="px-4 py-3 font-medium">Cakupan Target</th>
              <th className="px-4 py-3 text-right font-medium">Min. Belanja</th>
              <th className="px-4 py-3 text-right font-medium">Kuota</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f2ee]">
            {vouchers.map((v) => (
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
                          onClick={() => handleDelete(v.id)}
                          className="rounded border border-red-300 bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 cursor-pointer"
                        >
                          Hapus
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
            ))}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Voucher Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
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

              <div className="flex justify-end gap-2 border-t border-[#e4e2dc] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-[#14532d] px-4 py-2 font-semibold text-white hover:bg-[#166534] cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Voucher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
