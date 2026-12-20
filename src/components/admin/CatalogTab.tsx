"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, X } from "lucide-react";
import type { CatalogItem, ItemType } from "@/types/catalog";
import { formatRupiah, getDiscountPercent } from "@/lib/format";

interface CatalogTabProps {
  items: CatalogItem[];
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM = {
  id: "",
  name: "",
  category: "",
  item_type: "goods" as ItemType,
  base_price: 200000,
  sale_price: 150000,
  track_stock: true,
  stock: 10,
  estimated_duration: "3–5 hari kerja",
  summary: "",
  description: "",
  image_url: "",
  is_active: true,
};

export function CatalogTab({ items, onRefresh }: CatalogTabProps) {
  const [typeFilter, setTypeFilter] = useState<"all" | ItemType>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const visibleItems = items.filter(
    (it) => typeFilter === "all" || it.item_type === typeFilter
  );

  function openCreate() {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(item: CatalogItem) {
    setForm({
      id: item.id,
      name: item.name,
      category: item.category,
      item_type: item.item_type,
      base_price: item.base_price,
      sale_price: item.sale_price,
      track_stock: item.track_stock,
      stock: item.stock ?? 0,
      estimated_duration: item.estimated_duration || "3–5 hari kerja",
      summary: item.summary,
      description: item.description,
      image_url: item.image_url || "",
      is_active: item.is_active,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/catalog", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          id: form.id || undefined,
          stock: form.track_stock ? Number(form.stock) : null,
          image_url: form.image_url.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await onRefresh();
        setModalOpen(false);
        setNotice({
          type: "ok",
          text: form.id
            ? "Item katalog berhasil diperbarui di Supabase."
            : "Item katalog baru berhasil ditambahkan ke Supabase.",
        });
      } else {
        setNotice({
          type: "err",
          text: data.error || "Gagal menyimpan item katalog.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: CatalogItem) {
    setNotice(null);
    const res = await fetch(`/api/catalog?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    setPendingDeleteId(null);
    if (res.ok) {
      await onRefresh();
      setNotice({
        type: "ok",
        text: `"${item.name}" berhasil dihapus dari Supabase.`,
      });
    } else {
      setNotice({
        type: "err",
        text: data.error || "Gagal menghapus item katalog.",
      });
    }
  }

  const previewDiscount = getDiscountPercent(
    Number(form.base_price),
    Number(form.sale_price)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-1">
          {(
            [
              { id: "all", label: "Semua" },
              { id: "goods", label: "Barang" },
              { id: "service", label: "Jasa" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTypeFilter(t.id)}
              className={`rounded px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                typeFilter === t.id
                  ? "bg-white text-[#18181b] shadow-xs"
                  : "text-[#52525b]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Item</span>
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
              <th className="px-4 py-3 font-medium">Item</th>
              <th className="px-4 py-3 font-medium">Tipe & Kategori</th>
              <th className="px-4 py-3 text-right font-medium">Harga Jual</th>
              <th className="px-4 py-3 text-right font-medium">Stok / Info</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f2ee]">
            {visibleItems.map((item) => {
              const disc = getDiscountPercent(item.base_price, item.sale_price);
              return (
                <tr key={item.id} className="hover:bg-[#fafaf8]">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#18181b]">{item.name}</p>
                    <p className="line-clamp-1 text-[11px] text-[#52525b]">
                      {item.summary}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-[#18181b]">
                      {item.item_type === "goods" ? "Barang" : "Jasa"}
                    </span>
                    <span className="text-[#52525b]"> · {item.category}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <p className="font-semibold text-[#18181b]">
                      {formatRupiah(item.sale_price)}
                    </p>
                    {disc > 0 && (
                      <p className="text-[11px] text-[#14532d]">
                        Coret {formatRupiah(item.base_price)} (-{disc}%)
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {item.item_type === "service"
                      ? item.estimated_duration || "Unlimited"
                      : item.track_stock
                      ? `${item.stock ?? 0} unit`
                      : "Unlimited"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`font-semibold ${
                        item.is_active ? "text-[#14532d]" : "text-[#71717a]"
                      }`}
                    >
                      {item.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label="Edit item"
                        className="rounded border border-[#d4d2cb] bg-white p-1.5 text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {pendingDeleteId === item.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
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
                          onClick={() => setPendingDeleteId(item.id)}
                          aria-label="Hapus item"
                          className="rounded border border-[#d4d2cb] bg-white p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-[#e4e2dc] bg-[#fafaf8] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e4e2dc] pb-3">
              <h3 className="font-display text-base font-semibold text-[#18181b]">
                {form.id ? "Edit Item Katalog" : "Tambah Item Katalog"}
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
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Nama Item
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Kategori
                  </label>
                  <input
                    type="text"
                    required
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    placeholder="Template Digital, Pengembangan Web..."
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-[#18181b]">
                    Tipe Item
                  </label>
                  <select
                    value={form.item_type}
                    onChange={(e) => {
                      const t = e.target.value as ItemType;
                      setForm({
                        ...form,
                        item_type: t,
                        track_stock: t === "goods",
                      });
                    }}
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  >
                    <option value="goods">Barang (goods)</option>
                    <option value="service">Jasa (service)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#18181b]">
                    Harga Normal (Coret)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.base_price}
                    onChange={(e) =>
                      setForm({ ...form, base_price: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#18181b]">
                    Harga Jual ({previewDiscount > 0 ? `-${previewDiscount}%` : "Normal"})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.sale_price}
                    onChange={(e) =>
                      setForm({ ...form, sale_price: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {form.item_type === "goods" ? (
                  <div className="flex items-end gap-3">
                    <label className="flex items-center gap-2 py-2">
                      <input
                        type="checkbox"
                        checked={form.track_stock}
                        onChange={(e) =>
                          setForm({ ...form, track_stock: e.target.checked })
                        }
                        className="accent-[#14532d]"
                      />
                      <span>Lacak Stok</span>
                    </label>
                    {form.track_stock && (
                      <div className="flex-1">
                        <label className="block font-medium text-[#18181b]">
                          Jumlah Stok
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.stock}
                          onChange={(e) =>
                            setForm({ ...form, stock: Number(e.target.value) })
                          }
                          className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 font-mono"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-[#18181b]">
                      Estimasi Pengerjaan
                    </label>
                    <input
                      type="text"
                      value={form.estimated_duration}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          estimated_duration: e.target.value,
                        })
                      }
                      className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-medium text-[#18181b]">
                    URL Gambar (opsional)
                  </label>
                  <input
                    type="text"
                    value={form.image_url}
                    onChange={(e) =>
                      setForm({ ...form, image_url: e.target.value })
                    }
                    placeholder="/images/item-ui-kit.jpg"
                    className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Ringkasan Singkat
                </label>
                <input
                  type="text"
                  required
                  value={form.summary}
                  onChange={(e) =>
                    setForm({ ...form, summary: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-medium text-[#18181b]">
                  Deskripsi Lengkap
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2"
                />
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
                <span>Tampilkan aktif di katalog publik</span>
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
                  {saving ? "Menyimpan..." : "Simpan Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
