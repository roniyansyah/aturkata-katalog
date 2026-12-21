"use client";

import Link from "next/link";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 text-center text-ink">
      <p className="font-mono text-xs font-semibold text-red-700">ERROR</p>
      <h1 className="mt-2 font-display text-2xl font-bold">
        Terjadi Gangguan Sementara
      </h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        Maaf, halaman gagal dimuat. Silakan muat ulang atau kembali ke halaman
        utama katalog.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
        >
          Coba Lagi
        </button>
        <Link
          href="/"
          className="rounded-md border border-stroke bg-white px-4 py-2.5 text-xs font-semibold text-ink hover:bg-surface"
        >
          Ke Katalog
        </Link>
      </div>
    </div>
  );
}
