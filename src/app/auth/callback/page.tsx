"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState("Memproses otentikasi Google...");

  useEffect(() => {
    async function finalizeGoogleAuth() {
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setStatus("Konfigurasi Supabase belum aktif.");
        return;
      }

      // Check hash fragment or existing session from Supabase redirect
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
      );
      let accessToken = hashParams.get("access_token");

      if (!accessToken) {
        const { data } = await supabase.auth.getSession();
        accessToken = data.session?.access_token || null;
      }

      if (!accessToken) {
        const searchParams = new URLSearchParams(window.location.search);
        const code = searchParams.get("code");
        if (code) {
          const { data } = await supabase.auth.exchangeCodeForSession(code);
          accessToken = data.session?.access_token || null;
        }
      }

      if (!accessToken) {
        setStatus("Sesi Google tidak ditemukan. Mengalihkan kembali...");
        setTimeout(() => router.replace("/"), 1500);
        return;
      }

      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "google-callback",
          accessToken,
        }),
      });

      if (res.ok) {
        router.replace("/");
      } else {
        setStatus("Gagal menyelesaikan login Google. Mengalihkan...");
        setTimeout(() => router.replace("/"), 1500);
      }
    }

    finalizeGoogleAuth();
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#fafaf8] p-4">
      <div className="rounded-lg border border-[#e4e2dc] bg-white px-6 py-5 text-center shadow-sm">
        <p className="font-display text-sm font-semibold text-[#18181b]">
          {status}
        </p>
      </div>
    </div>
  );
}
