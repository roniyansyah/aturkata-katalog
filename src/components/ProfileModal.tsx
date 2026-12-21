"use client";

import { useEffect, useState } from "react";
import {
  X,
  KeyRound,
  LogOut,
  CheckCircle2,
  Mail,
  Phone,
  Pencil,
  Save,
  AlertTriangle,
} from "lucide-react";
import type { UserSession } from "@/types/catalog";
import { useOverlayDismiss } from "@/hooks/useOverlayDismiss";
import { LoadingSpinner } from "@/components/ui/LoadingState";

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
  user: UserSession | null;
  onLogout: () => Promise<void>;
  onUserUpdate?: (updated: UserSession) => void;
}

function getSkipKey(userId: string) {
  return `aturkata_wa_skip_${userId}`;
}

export function ProfileModal({
  open,
  onClose,
  user,
  onLogout,
  onUserUpdate,
}: ProfileModalProps) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // WhatsApp edit state inside ProfileModal
  const [editingWa, setEditingWa] = useState(false);
  const [waDraft, setWaDraft] = useState("");
  const [waSaving, setWaSaving] = useState(false);
  const [waMsg, setWaMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Auto prompt for missing WhatsApp (e.g., after Google login)
  const [promptOpen, setPromptOpen] = useState(false);
  const [promptWa, setPromptWa] = useState("");
  const [promptSaving, setPromptSaving] = useState(false);
  const [promptError, setPromptError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user) {
      setWaDraft(user.whatsapp || "");
      setEditingWa(false);
      setWaMsg(null);
    }
  }, [open, user]);

  useEffect(() => {
    if (!user) {
      setPromptOpen(false);
      return;
    }
    if (user.whatsapp && user.whatsapp.trim().length > 0) {
      setPromptOpen(false);
      return;
    }
    if (open) {
      setPromptOpen(false);
      return;
    }

    let skipped = false;
    try {
      skipped = sessionStorage.getItem(getSkipKey(user.id)) === "1";
    } catch {
      skipped = false;
    }
    if (!skipped) {
      setPromptWa("");
      setPromptError(null);
      setPromptOpen(true);
    }
  }, [user, open]);

  function skipPrompt() {
    if (user) {
      try {
        sessionStorage.setItem(getSkipKey(user.id), "1");
      } catch {
        // Ignore storage restrictions
      }
    }
    setPromptOpen(false);
    setPromptError(null);
  }

  useOverlayDismiss(Boolean(open && user), onClose);
  useOverlayDismiss(Boolean(promptOpen && !open && user), skipPrompt);

  async function submitWhatsappUpdate(rawWhatsapp: string) {
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ whatsapp: rawWhatsapp }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      user?: UserSession;
      error?: string;
    };
    if (!res.ok || !data.user) {
      throw new Error(data.error || "Gagal menyimpan nomor WhatsApp.");
    }
    try {
      sessionStorage.removeItem(getSkipKey(data.user.id));
    } catch {
      // Ignore storage restrictions
    }
    onUserUpdate?.(data.user);
    return data.user;
  }

  async function handleSaveWaFromProfile(e: React.FormEvent) {
    e.preventDefault();
    setWaSaving(true);
    setWaMsg(null);
    try {
      const updated = await submitWhatsappUpdate(waDraft);
      setWaDraft(updated.whatsapp);
      setEditingWa(false);
      setWaMsg({
        type: "ok",
        text: "Nomor WhatsApp berhasil disimpan ke profil Anda.",
      });
    } catch (err) {
      setWaMsg({
        type: "err",
        text:
          err instanceof Error
            ? err.message
            : "Terjadi gangguan saat menyimpan nomor WhatsApp.",
      });
    } finally {
      setWaSaving(false);
    }
  }

  async function handleSaveWaFromPrompt(e: React.FormEvent) {
    e.preventDefault();
    setPromptSaving(true);
    setPromptError(null);
    try {
      await submitWhatsappUpdate(promptWa);
      setPromptOpen(false);
    } catch (err) {
      setPromptError(
        err instanceof Error
          ? err.message
          : "Terjadi gangguan saat menyimpan nomor WhatsApp."
      );
    } finally {
      setPromptSaving(false);
    }
  }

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

  if (!user) return null;

  return (
    <>
      {promptOpen && !open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-prompt-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) skipPrompt();
          }}
        >
          <div className="w-full max-w-md rounded-lg border border-hairline bg-canvas p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <h2
                  id="wa-prompt-title"
                  className="font-display text-lg font-semibold text-ink"
                >
                  Lengkapi Nomor WhatsApp
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  Akun{" "}
                  {user.auth_provider === "google" ? "Google" : "Anda"} belum
                  memiliki nomor WhatsApp. Nomor ini penting untuk konfirmasi
                  pesanan, pembaruan progres, dan bantuan admin.
                </p>
              </div>
              <button
                type="button"
                onClick={skipPrompt}
                aria-label="Lewati sementara"
                className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWaFromPrompt} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Nomor WhatsApp Aktif
                </label>
                <input
                  type="tel"
                  required
                  value={promptWa}
                  onChange={(e) => setPromptWa(e.target.value)}
                  placeholder="081234567890"
                  autoFocus
                  className="mt-1.5 w-full rounded-md border border-stroke bg-white px-3 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  Gunakan format <span className="font-mono">08...</span> atau{" "}
                  <span className="font-mono">628...</span>. Bisa diubah kapan
                  saja lewat menu Profil.
                </p>
              </div>

              {promptError && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {promptError}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={promptSaving}
                  onClick={skipPrompt}
                  className="rounded-md border border-stroke bg-white px-4 py-2 text-xs font-semibold text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
                >
                  Nanti saja
                </button>
                <button
                  type="submit"
                  disabled={promptSaving || !promptWa.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-55 cursor-pointer"
                >
                  {promptSaving ? (
                    <LoadingSpinner className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {promptSaving ? "Menyimpan..." : "Simpan Nomor WA"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-hairline bg-canvas p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
              <div>
                <h2
                  id="profile-modal-title"
                  className="font-display text-lg font-semibold text-ink"
                >
                  Profil Pengguna
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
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
                className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!user.whatsapp && !editingWa && (
              <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                <div className="flex-1 leading-relaxed">
                  Nomor WhatsApp belum diisi. Lengkapi agar admin mudah
                  menghubungi Anda terkait pesanan.
                </div>
              </div>
            )}

            <div className="mt-4 space-y-3 rounded-md border border-hairline bg-white p-4 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-ink-muted">
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email</span>
                </span>
                <span className="font-medium text-ink break-all text-right">
                  {user.email}
                </span>
              </div>

              <div className="border-t border-surface pt-2.5">
                {!editingWa ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-ink-muted">
                      <Phone className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono font-medium tabular-nums ${
                          user.whatsapp ? "text-ink" : "text-amber-700"
                        }`}
                      >
                        {user.whatsapp ? `+${user.whatsapp}` : "Belum diisi"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setWaDraft(user.whatsapp || "");
                          setWaMsg(null);
                          setEditingWa(true);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-stroke bg-canvas px-2 py-1 text-[11px] font-semibold text-ink hover:bg-surface cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{user.whatsapp ? "Ubah" : "Isi"}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSaveWaFromProfile}
                    className="space-y-2.5"
                  >
                    <label className="inline-flex items-center gap-1.5 text-ink-muted font-medium">
                      <Phone className="h-3.5 w-3.5" />
                      <span>Edit Nomor WhatsApp</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={waDraft}
                      onChange={(e) => setWaDraft(e.target.value)}
                      placeholder="081234567890"
                      className="w-full rounded-md border border-stroke bg-canvas px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:bg-white focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        disabled={waSaving}
                        onClick={() => {
                          setEditingWa(false);
                          setWaDraft(user.whatsapp || "");
                          setWaMsg(null);
                        }}
                        className="rounded-md border border-stroke bg-white px-3 py-1.5 text-[11px] font-semibold text-ink-muted hover:bg-surface cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={waSaving || !waDraft.trim()}
                        className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-accent-hover disabled:opacity-55 cursor-pointer"
                      >
                        {waSaving ? (
                          <LoadingSpinner className="h-3 w-3" />
                        ) : (
                          <Save className="h-3 w-3" />
                        )}
                        <span>{waSaving ? "Menyimpan..." : "Simpan WA"}</span>
                      </button>
                    </div>
                  </form>
                )}

                {waMsg && (
                  <p
                    className={`mt-2.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium ${
                      waMsg.type === "ok"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {waMsg.text}
                  </p>
                )}
              </div>
            </div>

            <form onSubmit={handleResetRequest} className="mt-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Permintaan Reset Password
                </label>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Ajukan permintaan reset password ke Admin jika ingin mengganti
                  kata sandi akun Anda.
                </p>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan tambahan untuk admin (opsional)"
                  className="mt-2 w-full rounded-md border border-stroke bg-white px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-accent bg-white px-4 py-2.5 text-xs font-semibold text-accent hover:bg-accent hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <LoadingSpinner className="h-3.5 w-3.5" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
                <span>
                  {submitting
                    ? "Mengirim Permintaan..."
                    : "Ajukan Reset Password"}
                </span>
              </button>
            </form>

            <div className="mt-5 border-t border-hairline pt-4">
              <button
                type="button"
                onClick={async () => {
                  await onLogout();
                  onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-hairline transition-colors cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
