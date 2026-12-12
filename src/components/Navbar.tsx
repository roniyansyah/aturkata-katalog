"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import type { UserSession } from "@/types/catalog";

interface NavbarProps {
  storeName?: string;
  cartCount?: number;
  onOpenCart?: () => void;
  user: UserSession | null;
  onOpenAuth: () => void;
  onLogout: () => void;
}

export function Navbar({
  storeName = "AturKata",
  cartCount = 0,
  onOpenCart,
  user,
  onOpenAuth,
  onLogout,
}: NavbarProps) {
  const pathname = usePathname();

  const navLinkClass = (href: string) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return `whitespace-nowrap shrink-0 text-sm font-medium transition-colors pb-0.5 border-b ${
      active
        ? "text-[#18181b] border-[#14532d]"
        : "text-[#52525b] border-transparent hover:text-[#18181b] hover:border-[#d4d2cb]"
    }`;
  };

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[#e4e2dc] bg-[#fafaf8]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <Link
          href="/katalog"
          className="font-display text-lg font-bold tracking-tight text-[#18181b] whitespace-nowrap shrink-0"
        >
          {storeName}
        </Link>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navigasi Utama"
          className="flex items-center gap-5 overflow-x-auto sm:gap-7"
        >
          <Link href="/katalog" className={navLinkClass("/katalog")}>
            Katalog
          </Link>
          <Link href="/pesanan" className={navLinkClass("/pesanan")}>
            Cek Pesanan
          </Link>
          {user?.role === "admin" && (
            <Link href="/admin" className={navLinkClass("/admin")}>
              Admin
            </Link>
          )}
          {user ? (
            <button
              type="button"
              onClick={onLogout}
              className="whitespace-nowrap shrink-0 text-sm font-medium text-[#52525b] hover:text-[#18181b] transition-colors cursor-pointer"
            >
              Keluar
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="whitespace-nowrap shrink-0 text-sm font-medium text-[#52525b] hover:text-[#18181b] transition-colors cursor-pointer"
            >
              Masuk
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          {onOpenCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14532d]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keranjang</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          ) : (
            <Link
              href="/katalog"
              className="inline-flex items-center gap-2 rounded-md bg-[#14532d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Buka Katalog</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
