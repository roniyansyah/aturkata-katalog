"use client";

import { useState } from "react";
import { X, Lock, UserCheck } from "lucide-react";
import type { UserSession } from "@/types/catalog";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: UserSession) => void;
}

export function AuthModal({ open, onClose, onSuccess }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "login",
          email,
          password,
          fullName,
          whatsapp,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk.");
      } else {
        onSuccess(data.user);
        onClose();
      }
    } catch {
      setError("Terjadi gangguan jaringan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickRole(mode: "demo-admin" | "demo-user") {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onSuccess(data.user);
        onClose();
      }
    } catch {
      setError("Gagal memuat sesi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-[#e4e2dc] bg-[#fafaf8] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e2dc] pb-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-semibold text-[#18181b]"
            >
              Masuk ke Akun
            </h2>
            <p className="mt-1 text-xs text-[#52525b]">
              Simpan riwayat pesanan otomatis atau kelola katalog sebagai admin.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal masuk"
            className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#18181b]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@domain.com"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#18181b]">
              Kata Sandi
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 4 karakter"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#52525b]">
                Nama (opsional)
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama Anda"
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#52525b]">
                WhatsApp (opsional)
              </label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="0812..."
                className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700 border border-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="mt-5 border-t border-[#e4e2dc] pt-4">
          <p className="text-xs font-medium text-[#52525b]">
            Akses Cepat Pratinjau
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickRole("demo-user")}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs font-medium text-[#18181b] hover:bg-[#f3f2ee] transition-colors cursor-pointer"
            >
              <UserCheck className="h-3.5 w-3.5 text-[#14532d]" />
              <span>Pelanggan</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => handleQuickRole("demo-admin")}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs font-medium text-[#18181b] hover:bg-[#f3f2ee] transition-colors cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5 text-[#14532d]" />
              <span>Admin Toko</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
