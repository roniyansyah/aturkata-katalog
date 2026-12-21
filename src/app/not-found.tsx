import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <p className="font-mono text-xs font-semibold text-accent">404</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-ink">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Halaman yang Anda cari mungkin telah dipindahkan atau alamatnya kurang
          tepat.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-md bg-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover transition-colors"
        >
          Kembali ke Katalog
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
