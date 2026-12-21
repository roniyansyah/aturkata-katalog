"use client";

import { useState } from "react";
import { X, KeyRound, LogOut, CheckCircle2, Mail, Phone } from "lucide-react";
import type { UserSession } from "@/types/catalog";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { LoadingSpinner } from "@/components/ui/LoadingState";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: UserSession | null;
  onLogout: () => Promise<void>;
}

export function ProfileModal({
  open,
  onClose,
  user,
  onLogout,
}: ProfileModalProps) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useOverlayDismiss(Boolean(open && user), onClose);

  if (!open || !user) return null;

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmittedMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Gagal mengajukan reset password.");
      } else {
        setSubmittedMsg(
          "Permintaan reset password berhasil dicatat dan telah diteruskan ke Dashboard Admin."
        );
        setNote("");
      }
    } catch {
      setErrorMsg("Terjadi gangguan jaringan saat mengirim permintaan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-lg border border-[#e4e2dc] bg-[#fafaf8] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e2dc] pb-4">
          <div>
            <h2
              id="profile-modal-title"
              className="font-display text-lg font-semibold text-[#18181b]"
            >
              Profil Pengguna
            </h2>
            <p className="mt-0.5 text-xs text-[#52525b]">
              {user.full_name} ·{" "}
              <span className="capitalize">
                {user.role === "admin" ? "Admin" : "Pelanggan"}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="rounded-md p-1.5 text-[#52525b] hover:bg-[#f3f2ee] hover:text-[#18181b] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 rounded-md border border-[#e4e2dc] bg-white p-4 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-[#52525b]">
              <Mail className="h-3.5 w-3.5" />
              <span>Email</span>
            </span>
            <span className="font-medium text-[#18181b]">{user.email}</span>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#f3f2ee] pt-2.5">
            <span className="inline-flex items-center gap-1.5 text-[#52525b]">
              <Phone className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </span>
            <span className="font-mono font-medium text-[#18181b] tabular-nums">
              {user.whatsapp ? `+${user.whatsapp}` : "Belum diisi"}
            </span>
          </div>
        </div>

        <form onSubmit={handleResetRequest} className="mt-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#18181b]">
              Permintaan Reset Password
            </label>
            <p className="mt-0.5 text-[11px] text-[#52525b]">
              Ajukan permintaan reset password ke Admin jika ingin mengganti kata
              sandi akun Anda.
            </p>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan untuk admin (opsional)"
              className="mt-2 w-full rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs text-[#18181b] focus:border-[#14532d] focus:outline-none"
            />
          </div>

          {submittedMsg && (
            <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{submittedMsg}</span>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-[#14532d] bg-white px-4 py-2.5 text-xs font-semibold text-[#14532d] hover:bg-[#14532d] hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? (
              <LoadingSpinner className="h-3.5 w-3.5" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            <span>
              {submitting ? "Mengirim Permintaan..." : "Ajukan Reset Password"}
            </span>
          </button>
        </form>

        <div className="mt-5 border-t border-[#e4e2dc] pt-4">
          <button
            type="button"
            onClick={async () => {
              await onLogout();
              onClose();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#f3f2ee] px-4 py-2 text-xs font-semibold text-[#18181b] hover:bg-[#e4e2dc] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar dari Akun</span>
          </button>
        </div>
      </div>
    </div>
  );
}
