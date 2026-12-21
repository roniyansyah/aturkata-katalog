"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Save, Pencil, AlertTriangle, X } from "lucide-react";
import type { ManualPaymentAccount, StoreSettings } from "@/types/catalog";
import { LoadingSpinner } from "@/components/ui/LoadingState";

interface SettingsTabProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const TEMPLATE_VARIABLES = [
  "{{invoice_number}}",
  "{{customer_name}}",
  "{{items_summary}}",
  "{{total_amount}}",
  "{{proof_status}}",
];

export function SettingsTab({ settings, onRefresh }: SettingsTabProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [isEditing, setIsEditing] = useState(false);
  const [confirmSave, setConfirmSave] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setForm(settings);
    }
  }, [settings, isEditing]);

  function startEditing() {
    setForm(settings);
    setConfirmSave(false);
    setSavedNotice(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    setForm(settings);
    setConfirmSave(false);
    setIsEditing(false);
  }

  function addAccount() {
    const newAcc: ManualPaymentAccount = {
      id: `acc-${Date.now()}`,
      label: "Bank Baru",
      account_number: "",
      account_holder: "",
      instructions: "",
    };
    setForm((prev) => ({
      ...prev,
      manual_payment_accounts: [...prev.manual_payment_accounts, newAcc],
    }));
  }

  function updateAccount(
    id: string,
    patch: Partial<ManualPaymentAccount>
  ) {
    setForm((prev) => ({
      ...prev,
      manual_payment_accounts: prev.manual_payment_accounts.map((a) =>
        a.id === id ? { ...a, ...patch } : a
      ),
    }));
  }

  function removeAccount(id: string) {
    setForm((prev) => ({
      ...prev,
      manual_payment_accounts: prev.manual_payment_accounts.filter(
        (a) => a.id !== id
      ),
    }));
  }

  function insertPlaceholder(token: string) {
    setForm((prev) => ({
      ...prev,
      wa_confirmation_template: `${prev.wa_confirmation_template}${
        prev.wa_confirmation_template.endsWith(" ") ? "" : " "
      }${token}`,
    }));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEditing) return;
    setSavedNotice(null);
    setConfirmSave(true);
  }

  async function executeSave() {
    setSaving(true);
    setSavedNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) {
        await onRefresh();
        setConfirmSave(false);
        setIsEditing(false);
        setSavedNotice({
          type: "ok",
          text: "Pengaturan toko & WhatsApp konfirmasi disimpan.",
        });
      } else {
        setConfirmSave(false);
        setSavedNotice({
          type: "err",
          text: data.error || "Gagal menyimpan pengaturan toko.",
        });
      }
    } catch {
      setConfirmSave(false);
      setSavedNotice({
        type: "err",
        text: "Terjadi kesalahan koneksi saat menyimpan pengaturan.",
      });
    } finally {
      setSaving(false);
    }
  }

  const previewMessage = (form.wa_confirmation_template || "")
    .replaceAll("{{invoice_number}}", "INV-20261212-8492")
    .replaceAll("{{customer_name}}", "Nadia Kusuma")
    .replaceAll("{{items_summary}}", "Editorial UI Design System (1x)")
    .replaceAll("{{total_amount}}", "Rp 299.000")
    .replaceAll("{{proof_status}}", "Menunggu Verifikasi");

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-xs">
      {/* Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e4e2dc] bg-white px-5 py-3.5">
        <div>
          <p className="font-semibold text-[#18181b]">
            {isEditing ? "Mode Edit Aktif" : "Mode Lihat (Terkunci)"}
          </p>
          <p className="text-[11px] text-[#52525b]">
            {isEditing
              ? "Ubah pengaturan yang diperlukan, lalu klik Simpan Perubahan untuk mengonfirmasi."
              : "Klik Edit Pengaturan untuk membuka perubahan data toko."}
          </p>
        </div>
        {!isEditing ? (
          <button
            type="button"
            onClick={startEditing}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Edit Pengaturan</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={cancelEditing}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3.5 py-2 text-xs font-semibold text-[#52525b] hover:bg-[#f3f2ee] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Batal Edit</span>
          </button>
        )}
      </div>

      {savedNotice && (
        <p
          className={`rounded-md border px-4 py-2.5 font-medium ${
            savedNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {savedNotice.text}
        </p>
      )}

      <fieldset
        disabled={!isEditing || saving}
        className={`space-y-6 ${!isEditing ? "opacity-85" : ""}`}
      >
      {/* Store & WA Confirmation */}
      <div className="rounded-lg border border-[#e4e2dc] bg-white p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#18181b]">
          Profil Toko & WhatsApp Konfirmasi Pembayaran
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block font-medium text-[#18181b]">
              Nama Toko / Studio
            </label>
            <input
              type="text"
              required
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-[#18181b]">
              Batas Kedaluwarsa Invoice (Jam)
            </label>
            <input
              type="number"
              min={1}
              max={168}
              value={form.invoice_expiry_hours}
              onChange={(e) =>
                setForm({
                  ...form,
                  invoice_expiry_hours: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-[#18181b]">
              Jumlah Item per Halaman
            </label>
            <input
              type="number"
              min={1}
              max={50}
              required
              value={form.catalog_page_size ?? 5}
              onChange={(e) =>
                setForm({
                  ...form,
                  catalog_page_size: Number(e.target.value),
                })
              }
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono"
            />
            <p className="mt-1 text-[11px] text-[#71717a]">
              Default 5 item per halaman di katalog publik.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-medium text-[#18181b]">
              Tagline Katalog
            </label>
            <input
              type="text"
              value={form.store_tagline}
              onChange={(e) =>
                setForm({ ...form, store_tagline: e.target.value })
              }
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-medium text-[#18181b]">
              Email Dukungan & Privasi
            </label>
            <input
              type="email"
              value={form.support_email || ""}
              onChange={(e) =>
                setForm({ ...form, support_email: e.target.value })
              }
              placeholder="admin@aturkata.my.id"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2"
            />
            <p className="mt-1 text-[11px] text-[#71717a]">
              Ditampilkan otomatis di halaman Contact & Privacy Policy.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block font-medium text-[#18181b]">
              Nomor WhatsApp Utama Toko
            </label>
            <input
              type="text"
              required
              value={form.wa_primary_number}
              onChange={(e) =>
                setForm({ ...form, wa_primary_number: e.target.value })
              }
              placeholder="6281234567890"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono"
            />
          </div>
          <div>
            <label className="block font-medium text-[#18181b]">
              Nomor WA Khusus Konfirmasi Pembayaran (Opsional)
            </label>
            <input
              type="text"
              value={form.wa_confirmation_number}
              onChange={(e) =>
                setForm({ ...form, wa_confirmation_number: e.target.value })
              }
              placeholder="Kosongkan untuk pakai WA utama"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono"
            />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <label className="block font-medium text-[#18181b]">
              Template Pesan Konfirmasi WhatsApp
            </label>
            <textarea
              rows={6}
              value={form.wa_confirmation_template}
              onChange={(e) =>
                setForm({ ...form, wa_confirmation_template: e.target.value })
              }
              className="w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] p-3 font-sans leading-relaxed"
            />
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insertPlaceholder(v)}
                  className="rounded border border-[#d4d2cb] bg-white px-2 py-1 font-mono text-[11px] text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
                >
                  + {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-medium text-[#52525b]">
              Pratinjau Pesan di Halaman Invoice User
            </p>
            <pre className="mt-1 h-[156px] overflow-y-auto whitespace-pre-wrap rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-3 font-sans text-xs leading-relaxed text-[#18181b]">
              {previewMessage}
            </pre>
          </div>
        </div>
      </div>

      {/* Manual Payment Accounts */}
      <div className="rounded-lg border border-[#e4e2dc] bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#18181b]">
              Rekening Bank, QRIS & E-Wallet Manual
            </h2>
            <p className="text-[#52525b]">
              Ditampilkan pada halaman invoice untuk pembayaran transfer manual.
            </p>
          </div>
          <button
            type="button"
            onClick={addAccount}
            className="inline-flex items-center gap-1 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-1.5 font-semibold text-[#18181b] hover:bg-[#f3f2ee] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Rekening</span>
          </button>
        </div>

        <div className="space-y-3">
          {form.manual_payment_accounts.map((acc) => (
            <div
              key={acc.id}
              className="grid gap-3 rounded-md border border-[#e4e2dc] bg-[#fafaf8] p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-3">
                <label className="block font-medium text-[#52525b]">
                  Bank / Channel
                </label>
                <input
                  type="text"
                  value={acc.label}
                  onChange={(e) =>
                    updateAccount(acc.id, { label: e.target.value })
                  }
                  className="mt-1 w-full rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-medium text-[#52525b]">
                  No. Rekening / ID
                </label>
                <input
                  type="text"
                  value={acc.account_number}
                  onChange={(e) =>
                    updateAccount(acc.id, { account_number: e.target.value })
                  }
                  className="mt-1 w-full rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5 font-mono"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block font-medium text-[#52525b]">
                  Atas Nama
                </label>
                <input
                  type="text"
                  value={acc.account_holder}
                  onChange={(e) =>
                    updateAccount(acc.id, { account_holder: e.target.value })
                  }
                  className="mt-1 w-full rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-[#52525b]">
                  Instruksi
                </label>
                <input
                  type="text"
                  value={acc.instructions}
                  onChange={(e) =>
                    updateAccount(acc.id, { instructions: e.target.value })
                  }
                  className="mt-1 w-full rounded border border-[#d4d2cb] bg-white px-2.5 py-1.5"
                />
              </div>
              <div className="flex items-end justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() => removeAccount(acc.id)}
                  aria-label="Hapus rekening"
                  className="rounded border border-[#d4d2cb] bg-white p-2 text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modular Duitku Toggle */}
      <div className="rounded-lg border border-[#e4e2dc] bg-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#18181b]">
              Modul Pembayaran Otomatis (Duitku)
            </h2>
            <p className="mt-0.5 text-[#52525b]">
              Status kredensial server:{" "}
              <strong>
                {settings.duitku_credentials_configured
                  ? `Terpasang (${settings.duitku_env?.toUpperCase()})`
                  : "Belum dikonfigurasi di environment server (fallback ke manual)"}
              </strong>
            </p>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3.5 py-2 font-semibold text-[#18181b]">
            <input
              type="checkbox"
              checked={form.duitku_enabled}
              onChange={(e) =>
                setForm({ ...form, duitku_enabled: e.target.checked })
              }
              className="accent-[#14532d]"
            />
            <span>Aktifkan Duitku</span>
          </label>
        </div>
      </div>

      </fieldset>

      {isEditing && confirmSave && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3 text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">Konfirmasi Perubahan Pengaturan</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-900">
                Perubahan nama toko, nomor WhatsApp, rekening pembayaran, jumlah
                item per halaman, atau email dukungan akan langsung berlaku di
                seluruh halaman publik. Pastikan data sudah benar sebelum
                menyimpan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmSave(false)}
              className="rounded-md border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
            >
              Kembali
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={executeSave}
              className="inline-flex items-center gap-2 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <LoadingSpinner className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {saving ? "Menyimpan..." : "Ya, Simpan Perubahan"}
              </span>
            </button>
          </div>
        </div>
      )}

      {isEditing && !confirmSave && (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={cancelEditing}
            className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs font-semibold text-[#52525b] hover:bg-[#f3f2ee] disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-md bg-[#14532d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan Perubahan</span>
          </button>
        </div>
      )}
    </form>
  );
}
