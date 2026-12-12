"use client";

import { useEffect, useState } from "react";
import { X, Lock, UserCheck } from "lucide-react";
import type { UserSession } from "@/types/catalog";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface AuthModalProps {
  open: boolean;
  initialMode?: "login" | "register";
  onClose: () => void;
  onSuccess: (user: UserSession) => void;
}

export function AuthModal({
  open,
  initialMode = "login",
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialMode);
      setError(null);
    }
  }, [open, initialMode]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload =
        tab === "login"
          ? { mode: "login", email, password }
          : { mode: "register", fullName, email, whatsapp, password };

      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (tab === "login" ? "Gagal masuk." : "Gagal mendaftarkan akun.")
        );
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

  async function handleGoogleAuth() {
    setGoogleLoading(true);
    setError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        const redirectTo = `${window.location.origin}/auth/callback`;
        const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });
        if (!oauthErr && data?.url) {
          window.location.href = data.url;
          return;
        }
      }

      // Graceful preview fallback if Google OAuth provider is not enabled yet on Supabase dashboard
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "google-preview",
          email: "pengguna.google@gmail.com",
          fullName: "Pengguna Google",
        }),
      });
      const data = await res.json();
      if (res.ok && data.user) {
        onSuccess(data.user);
        onClose();
      } else {
        setError(data.error || "Gagal masuk dengan Google.");
      }
    } catch {
      setError("Gagal memulai otentikasi Google.");
    } finally {
      setGoogleLoading(false);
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
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-[#e4e2dc] bg-[#fafaf8] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e2dc] pb-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-lg font-semibold text-[#18181b]"
            >
              {tab === "login" ? "Masuk ke Akun" : "Daftar Akun Baru"}
            </h2>
            <p className="mt-1 text-xs text-[#52525b]">
              {tab === "login"
                ? "Masuk untuk melihat riwayat pesanan atau kelola toko."
                : "Buat akun agar riwayat pesanan dan invoice tersimpan otomatis."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal autentikasi"
            className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-md border border-[#e4e2dc] bg-[#f3f2ee] p-1">
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError(null);
            }}
            className={`rounded py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "login"
                ? "bg-white text-[#18181b] shadow-xs"
                : "text-[#52525b] hover:text-[#18181b]"
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError(null);
            }}
            className={`rounded py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "register"
                ? "bg-white text-[#18181b] shadow-xs"
                : "text-[#52525b] hover:text-[#18181b]"
            }`}
          >
            Daftar
          </button>
        </div>

        {/* Sign in with Google */}
        <button
          type="button"
          disabled={googleLoading || loading}
          onClick={handleGoogleAuth}
          className="mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>
            {googleLoading
              ? "Menghubungkan Google..."
              : tab === "login"
              ? "Masuk dengan Google"
              : "Daftar dengan Google"}
          </span>
        </button>

        <div className="my-4 flex items-center gap-3 text-[11px] text-[#71717a]">
          <span className="h-px flex-1 bg-[#e4e2dc]" />
          <span>atau dengan email</span>
          <span className="h-px flex-1 bg-[#e4e2dc]" />
        </div>

        {/* Manual Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === "register" && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#18181b]">
                  Nama Lengkap <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama Lengkap Anda"
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#18181b]">
                  Nomor WhatsApp <span className="text-red-600">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="081234567890"
                  className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-[#18181b]">
              Email <span className="text-red-600">*</span>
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
              Password <span className="text-red-600">*</span>
            </label>
            <input
              type="password"
              required
              minLength={tab === "register" ? 6 : 4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                tab === "register" ? "Minimal 6 karakter" : "Masukkan password"
              }
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="w-full rounded-md bg-[#14532d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {loading
              ? "Memproses..."
              : tab === "login"
              ? "Masuk"
              : "Daftar Akun"}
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
