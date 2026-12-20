"use client";

import Link from "next/link";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#fafaf8] px-4 text-center text-[#18181b]">
      <p className="font-mono text-xs font-semibold text-red-700">ERROR</p>
      <h1 className="mt-2 font-display text-2xl font-bold">
        Terjadi Gangguan Sementara
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#52525b]">
        Maaf, halaman gagal dimuat. Silakan muat ulang atau kembali ke halaman
        utama katalog.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] cursor-pointer"
        >
          Coba Lagi
        </button>
        <Link
          href="/"
          className="rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs font-semibold text-[#18181b] hover:bg-[#f3f2ee]"
        >
          Ke Katalog
        </Link>
      </div>
    </div>
  );
}
