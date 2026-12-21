"use client";

import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, X, Upload, AlertTriangle, Save } from "lucide-react";
import type { CatalogItem, ItemType } from "@/types/catalog";
import { formatRupiah, getDiscountPercent } from "@/lib/format";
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

type CatalogSortKey =
  | "created_at"
  | "name"
  | "category"
  | "sale_price"
  | "stock"
  | "is_active";

const CATALOG_SORT_OPTIONS: readonly SortOption<CatalogSortKey>[] = [
  { key: "created_at", label: "Terbaru Ditambahkan" },
  { key: "name", label: "Nama Item" },
  { key: "category", label: "Tipe & Kategori" },
  { key: "sale_price", label: "Harga Jual" },
  { key: "stock", label: "Stok" },
  { key: "is_active", label: "Status Aktif" },
];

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
  const [sortKey, setSortKey] = useState<CatalogSortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useOverlayDismiss(modalOpen, () => {
    setModalOpen(false);
    setConfirmSave(false);
  });

  const visibleItems = useMemo(() => {
    const matched = items.filter(
      (it) => typeFilter === "all" || it.item_type === typeFilter
    );
    return [...matched].sort((a, b) => {
      switch (sortKey) {
        case "created_at":
          return compareValues(
            new Date(a.created_at).getTime(),
            new Date(b.created_at).getTime(),
            sortDir
          );
        case "name":
          return compareValues(a.name, b.name, sortDir);
        case "category":
          return compareValues(
            `${a.item_type} ${a.category}`,
            `${b.item_type} ${b.category}`,
            sortDir
          );
        case "sale_price":
          return compareValues(a.sale_price, b.sale_price, sortDir);
        case "stock":
          return compareValues(
            a.item_type === "service" || !a.track_stock
              ? null
              : a.stock ?? 0,
            b.item_type === "service" || !b.track_stock
              ? null
              : b.stock ?? 0,
            sortDir
          );
        case "is_active":
          return compareValues(a.is_active, b.is_active, sortDir);
      }
    });
  }, [items, typeFilter, sortKey, sortDir]);

  const pagination = useTablePagination(
    visibleItems,
    `${typeFilter}|${sortKey}|${sortDir}`
  );

  function handleSort(key: CatalogSortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(
        key === "created_at" || key === "sale_price" || key === "is_active"
          ? "desc"
          : "asc"
      );
    }
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setUploadError(null);
    setConfirmSave(false);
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
    setUploadError(null);
    setConfirmSave(false);
    setModalOpen(true);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran file maksimal 5 MB.");
      return;
    }

    setUploadingImage(true);
    setUploadError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1400, 0.82);
      const res = await fetch("/api/catalog/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataUrl: compressed.dataUrl,
          fileName: file.name,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setUploadError(data.error || "Gagal mengunggah gambar produk.");
        return;
      }
      setForm((prev) => ({ ...prev, image_url: data.url! }));
    } catch {
      setUploadError("Gagal memproses file gambar.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function executeSave() {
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
        setConfirmSave(false);
        setModalOpen(false);
        setNotice({
          type: "ok",
          text: form.id
            ? "Item katalog berhasil diperbarui di Supabase."
            : "Item katalog baru berhasil ditambahkan ke Supabase.",
        });
      } else {
        setConfirmSave(false);
        setNotice({
          type: "err",
          text: data.error || "Gagal menyimpan item katalog.",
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

  async function handleDelete(item: CatalogItem) {
    setDeletingId(item.id);
    setNotice(null);
    try {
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
    } finally {
      setDeletingId(null);
    }
  }

  const previewDiscount = getDiscountPercent(
    Number(form.base_price),
    Number(form.sale_price)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-md border border-hairline bg-surface p-1">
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
                  ? "bg-white text-ink shadow-xs"
                  : "text-ink-muted"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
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

      <AdminSortToolbar
        options={CATALOG_SORT_OPTIONS}
        sortKey={sortKey}
        direction={sortDir}
        onSortKeyChange={(key) => {
          setSortKey(key);
          setSortDir(
            key === "created_at" || key === "sale_price" || key === "is_active"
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
        labelPrefix="item"
      />

      {/* Catalog Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {pagination.pagedItems.length === 0 ? (
          <div className="rounded-lg border border-hairline bg-white px-4 py-10 text-center text-xs text-ink-muted">
            Belum ada item katalog untuk filter ini.
          </div>
        ) : (
          pagination.pagedItems.map((item) => {
            const disc = getDiscountPercent(item.base_price, item.sale_price);
            return (
              <article
                key={item.id}
                className="rounded-lg border border-hairline bg-white p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {item.item_type === "goods" ? "Barang" : "Jasa"} ·{" "}
                      {item.category}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-semibold ${
                      item.is_active ? "text-accent" : "text-[#71717a]"
                    }`}
                  >
                    {item.is_active ? "Aktif" : "Nonaktif"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-md border border-surface bg-canvas p-2.5 text-[11px]">
                  <div>
                    <span className="block text-[10px] text-ink-muted">
                      Harga Jual
                    </span>
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {formatRupiah(item.sale_price)}
                    </span>
                    {disc > 0 && (
                      <span className="block font-mono text-accent">
                        -{disc}% ({formatRupiah(item.base_price)})
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[10px] text-ink-muted">
                      Stok / Info
                    </span>
                    <span className="font-mono text-ink tabular-nums">
                      {item.item_type === "service"
                        ? item.estimated_duration || "Unlimited"
                        : item.track_stock
                        ? `${item.stock ?? 0} unit`
                        : "Unlimited"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-stroke bg-white px-3 py-2 text-[11px] font-semibold text-ink hover:bg-surface cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Edit Item</span>
                  </button>
                  {pendingDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item)}
                        className="inline-flex items-center gap-1 rounded-md bg-red-600 px-3 py-2 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                      >
                        {deletingId === item.id && (
                          <LoadingSpinner className="h-3 w-3" />
                        )}
                        <span>{deletingId === item.id ? "Menghapus..." : "Hapus"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="rounded-md border border-stroke bg-white px-2.5 py-2 text-[11px] text-ink-muted cursor-pointer"
                      >
                        Batal
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(item.id)}
                      aria-label="Hapus item"
                      className="rounded-md border border-stroke bg-white p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Catalog Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-hairline bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-hairline bg-surface text-ink-muted">
              <SortableHeader
                label="Item"
                sortKey="name"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Tipe & Kategori"
                sortKey="category"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
              />
              <SortableHeader
                label="Harga Jual"
                sortKey="sale_price"
                activeKey={sortKey}
                direction={sortDir}
                onSort={handleSort}
                align="right"
              />
              <SortableHeader
                label="Stok / Info"
                sortKey="stock"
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
          <tbody className="divide-y divide-surface">
            {pagination.pagedItems.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-xs text-ink-muted"
                >
                  Belum ada item katalog untuk filter ini.
                </td>
              </tr>
            ) : (
              pagination.pagedItems.map((item) => {
              const disc = getDiscountPercent(item.base_price, item.sale_price);
              return (
                <tr key={item.id} className="hover:bg-canvas">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{item.name}</p>
                    <p className="line-clamp-1 text-[11px] text-ink-muted">
                      {item.summary}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-ink">
                      {item.item_type === "goods" ? "Barang" : "Jasa"}
                    </span>
                    <span className="text-ink-muted"> · {item.category}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    <p className="font-semibold text-ink">
                      {formatRupiah(item.sale_price)}
                    </p>
                    {disc > 0 && (
                      <p className="text-[11px] text-accent">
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
                        item.is_active ? "text-accent" : "text-[#71717a]"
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
                        className="rounded border border-stroke bg-white p-1.5 text-ink hover:bg-surface cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      {pendingDeleteId === item.id ? (
                        <>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item)}
                            className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                          >
                            {deletingId === item.id && (
                              <LoadingSpinner className="h-3 w-3" />
                            )}
                            <span>{deletingId === item.id ? "..." : "Hapus"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="rounded border border-stroke bg-white px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface cursor-pointer"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(item.id)}
                          aria-label="Hapus item"
                          className="rounded border border-stroke bg-white p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })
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
        itemLabel="item"
      />

      {/* Add / Edit Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-hairline bg-canvas p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h3 className="font-display text-base font-semibold text-ink">
                {form.id ? "Edit Item Katalog" : "Tambah Item Katalog"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-ink-muted hover:bg-surface cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-ink">
                    Nama Item
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-ink">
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
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-ink">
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
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                  >
                    <option value="goods">Barang (goods)</option>
                    <option value="service">Jasa (service)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-ink">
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
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-medium text-ink">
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
                    className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 font-mono"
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
                        className="accent-accent"
                      />
                      <span>Lacak Stok</span>
                    </label>
                    {form.track_stock && (
                      <div className="flex-1">
                        <label className="block font-medium text-ink">
                          Jumlah Stok
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.stock}
                          onChange={(e) =>
                            setForm({ ...form, stock: Number(e.target.value) })
                          }
                          className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2 font-mono"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block font-medium text-ink">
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
                      className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block font-medium text-ink">
                    Gambar Produk (Upload atau URL)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.image_url}
                      onChange={(e) =>
                        setForm({ ...form, image_url: e.target.value })
                      }
                      placeholder="https://... atau upload file"
                      className="min-w-0 flex-1 rounded-md border border-stroke bg-white px-3 py-2"
                    />
                    <label
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stroke bg-white px-3 py-2 font-semibold text-ink hover:bg-surface whitespace-nowrap cursor-pointer ${
                        uploadingImage ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      {uploadingImage ? (
                        <LoadingSpinner className="h-3.5 w-3.5 text-accent" />
                      ) : (
                        <Upload className="h-3.5 w-3.5 text-accent" />
                      )}
                      <span>{uploadingImage ? "Unggah..." : "Upload"}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleImageUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {uploadError && (
                    <p className="text-[11px] font-medium text-red-700">
                      {uploadError}
                    </p>
                  )}
                  {form.image_url && (
                    <div className="flex items-center gap-2 pt-1">
                      <img
                        src={form.image_url}
                        alt="Pratinjau gambar produk"
                        className="h-10 w-14 rounded border border-hairline object-cover bg-surface"
                      />
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, image_url: "" })}
                        className="text-[11px] font-medium text-red-600 hover:underline cursor-pointer"
                      >
                        Hapus gambar
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-medium text-ink">
                  Ringkasan Singkat
                </label>
                <input
                  type="text"
                  required
                  value={form.summary}
                  onChange={(e) =>
                    setForm({ ...form, summary: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-medium text-ink">
                  Deskripsi Lengkap
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-stroke bg-white px-3 py-2"
                />
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="accent-accent"
                />
                <span>Tampilkan aktif di katalog publik</span>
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
                        Konfirmasi Perubahan Item Katalog
                      </p>
                      <p className="mt-0.5 text-amber-900">
                        Perubahan pada <strong>{form.name}</strong> (harga,
                        stok, atau status aktif) akan langsung diperbarui di
                        katalog publik.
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
                      className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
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
                <div className="flex justify-end gap-2 border-t border-hairline pt-4">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                    className="rounded-md border border-stroke bg-white px-4 py-2 font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 font-semibold text-white hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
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
                        : "Simpan Item"}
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
