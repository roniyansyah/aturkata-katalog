import Link from "next/link";

interface SiteFooterProps {
  storeName?: string;
  showPromoNote?: boolean;
}

export function SiteFooter({
  storeName = "Katalog Aturkata",
  showPromoNote = false,
}: SiteFooterProps) {
  return (
    <footer className="no-print border-t border-[#e4e2dc] bg-[#f3f2ee] py-6">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-xs text-[#52525b]">
            <p className="font-medium text-[#18181b]">
              © {new Date().getFullYear()} {storeName}
            </p>
            {showPromoNote && (
              <p>
                Gunakan kode promo <span className="font-mono">HEMAT10</span>,{" "}
                <span className="font-mono">BARANG15</span>, atau{" "}
                <span className="font-mono">JASA250</span> saat checkout.
              </p>
            )}
          </div>

          <nav
            aria-label="Tautan Legal dan Kontak"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/contact"
              className="inline-flex items-center justify-center rounded-md border border-[#d4d2cb] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition-colors hover:border-[#14532d] hover:text-[#14532d] whitespace-nowrap"
            >
              Contact
            </Link>
            <Link
              href="/privacy-policy"
              className="inline-flex items-center justify-center rounded-md border border-[#d4d2cb] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition-colors hover:border-[#14532d] hover:text-[#14532d] whitespace-nowrap"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-of-service"
              className="inline-flex items-center justify-center rounded-md border border-[#d4d2cb] bg-white px-3 py-1.5 text-xs font-medium text-[#18181b] transition-colors hover:border-[#14532d] hover:text-[#14532d] whitespace-nowrap"
            >
              Terms of Service
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
