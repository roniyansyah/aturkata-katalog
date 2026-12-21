"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const startedRef = useRef(false);
  const [status, setStatus] = useState("Memproses otentikasi Google...");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  useEffect(() => {
    // Prevent React StrictMode double-invocation from consuming single-use OAuth codes
    // or re-reading an already cleared URL hash.
    if (startedRef.current) return;
    startedRef.current = true;

    async function finalizeGoogleAuth() {
      const hashRaw = window.location.hash.replace(/^#/, "");
      const hashParams = new URLSearchParams(hashRaw);
      const searchParams = new URLSearchParams(window.location.search);

      const oauthError =
        hashParams.get("error_description") ||
        searchParams.get("error_description") ||
        hashParams.get("error") ||
        searchParams.get("error");

      if (oauthError) {
        setStatus("Otentikasi Google dibatalkan atau gagal.");
        setErrorDetail(decodeURIComponent(oauthError.replaceAll("+", " ")));
        return;
      }

      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setStatus("Konfigurasi Supabase belum aktif.");
        setErrorDetail(
          "Pastikan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY sudah terpasang."
        );
        return;
      }

      let accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const code = searchParams.get("code");

      // Sync implicit hash session to Supabase browser client if available
      if (accessToken && refreshToken) {
        try {
          await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
        } catch {
          // Proceed using the verified access_token with our server endpoint
        }
      }

      // Exchange PKCE authorization code once (no race with detectSessionInUrl)
      if (!accessToken && code) {
        const { data, error: exchangeErr } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr) {
          setStatus("Gagal menukar kode otentikasi Google.");
          setErrorDetail(
            exchangeErr.message ||
              "Kode login sudah kedaluwarsa atau dibuka dari domain berbeda."
          );
          return;
        }
        accessToken = data.session?.access_token || null;
      }

      // Fallback: check existing persisted session
      if (!accessToken) {
        const { data } = await supabase.auth.getSession();
        accessToken = data.session?.access_token || null;
      }

      if (!accessToken) {
        setStatus("Sesi Google tidak ditemukan.");
        setErrorDetail(
          "Tidak ada token login yang diterima dari Supabase. Pastikan URL callback saat ini sudah terdaftar di Supabase > Authentication > URL Configuration > Redirect URLs."
        );
        return;
      }

      // Strip sensitive tokens/codes from browser address bar
      if (window.location.hash || window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      try {
        const res = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "google-callback",
            accessToken,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          user?: { id?: string; whatsapp?: string };
        };

        if (res.ok) {
          if (data.user?.id && !data.user.whatsapp) {
            try {
              sessionStorage.removeItem(`aturkata_wa_skip_${data.user.id}`);
            } catch {
              // Ignore storage restrictions
            }
          }
          setStatus("Login berhasil. Mengalihkan ke katalog...");
          window.location.replace("/");
          return;
        }

        setStatus("Gagal menyelesaikan sesi login Google.");
        setErrorDetail(
          data.error || "Server menolak verifikasi token Google Anda."
        );
      } catch {
        setStatus("Gagal menghubungi server otentikasi.");
        setErrorDetail("Periksa koneksi internet Anda lalu coba masuk kembali.");
      }
    }

    finalizeGoogleAuth();
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="w-full max-w-md rounded-lg border border-hairline bg-white px-6 py-6 text-center shadow-sm">
        <p className="font-display text-sm font-semibold text-ink">
          {status}
        </p>
        {errorDetail && (
          <>
            <p className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-left text-xs leading-relaxed text-red-700">
              {errorDetail}
            </p>
            <div className="mt-4">
              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
              >
                Kembali ke Katalog
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
