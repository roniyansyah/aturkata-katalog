"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingBag,
  User,
  ChevronDown,
  Menu,
  X,
  ExternalLink,
  LogOut,
} from "lucide-react";
import type { UserSession } from "@/types/catalog";

interface NavbarProps {
  storeName?: string;
  cartCount?: number;
  onOpenCart?: () => void;
  user: UserSession | null;
  onOpenAuth: (mode?: "login" | "register") => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
}

export function Navbar({
  storeName = "Katalog Aturkata",
  cartCount = 0,
  onOpenCart,
  user,
  onOpenAuth,
  onOpenProfile,
  onLogout,
}: NavbarProps) {
  const pathname = usePathname();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    }
    if (accountMenuOpen || mobileMenuOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [accountMenuOpen, mobileMenuOpen]);

  const isCatalogActive = pathname === "/" || pathname === "/katalog";
  const isOrderActive =
    pathname === "/pesanan" ||
    pathname.startsWith("/pesanan/") ||
    pathname === "/order" ||
    pathname.startsWith("/order/");
  const isAdminActive = pathname === "/admin" || pathname.startsWith("/admin/");

  const linkStyle = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors pb-0.5 border-b ${
      active
        ? "text-ink border-accent"
        : "text-ink-muted border-transparent hover:text-ink hover:border-stroke"
    }`;

  const mobileLinkStyle = (active: boolean) =>
    `flex items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors ${
      active
        ? "bg-accent/10 text-accent font-semibold"
        : "text-ink hover:bg-surface"
    }`;

  return (
    <header
      ref={headerRef}
      className="no-print sticky top-0 z-30 border-b border-hairline bg-canvas/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 md:gap-8 md:py-3.5 lg:px-8">
        {/* Zone 1: Single-element brand wordmark pointing to root / */}
        <Link
          href="/"
          className="font-display text-base sm:text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
        >
          {storeName}
        </Link>

        {/* Zone 2: Desktop Navigation links */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-7"
        >
          <a
            href="https://aturkata.my.id"
            target="_blank"
            rel="noreferrer"
            className={linkStyle(false)}
          >
            Beranda
          </a>
          <Link href="/" className={linkStyle(isCatalogActive)}>
            Katalog
          </Link>
          <Link href="/pesanan" className={linkStyle(isOrderActive)}>
            Order
          </Link>
          {user?.role === "admin" && (
            <Link href="/admin" className={linkStyle(isAdminActive)}>
              Admin
            </Link>
          )}
        </nav>

        {/* Zone 3 (Desktop): Cart + Account / Profil */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0">
          {onOpenCart ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="Keranjang Belanja"
              className="inline-flex items-center gap-2 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keranjang</span>
              <span className="font-mono tabular-nums">({cartCount})</span>
            </button>
          ) : (
            <Link
              href="/"
              aria-label="Buka Katalog dan Keranjang"
              className="inline-flex items-center gap-2 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Katalog</span>
            </Link>
          )}

          {/* Account / Profil Icon */}
          <div className="relative" ref={menuRef}>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  if (onOpenProfile) {
                    onOpenProfile();
                  } else {
                    setAccountMenuOpen((v) => !v);
                  }
                }}
                aria-label="Profil Akun"
                className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                <span>Profil</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-label="Menu Akun Masuk dan Daftar"
                  aria-expanded={accountMenuOpen}
                  className="inline-flex items-center gap-1.5 rounded-md border border-stroke bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-surface transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <User className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
                  <ChevronDown className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-40 rounded-md border border-hairline bg-white py-1 shadow-lg z-40">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuth("login");
                      }}
                      className="block w-full px-3.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenAuth("register");
                      }}
                      className="block w-full border-t border-surface px-3.5 py-2 text-left text-xs font-semibold text-accent hover:bg-surface cursor-pointer"
                    >
                      Daftar
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Fallback dropdown if a page did not pass onOpenProfile */}
            {user && !onOpenProfile && accountMenuOpen && (
              <div className="absolute right-0 mt-2 w-44 rounded-md border border-hairline bg-white py-1 shadow-lg z-40">
                <div className="border-b border-surface px-3.5 py-2 text-[11px] text-ink-muted">
                  <p className="font-semibold text-ink truncate">
                    {user.full_name}
                  </p>
                  <p className="truncate">{user.email}</p>
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onLogout();
                    }}
                    className="block w-full px-3.5 py-2 text-left text-xs font-semibold text-red-700 hover:bg-surface cursor-pointer"
                  >
                    Keluar
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Zone 3 (Mobile): Cart Icon Button with floating count + Burger Menu Button */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          {onOpenCart ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenCart();
              }}
              aria-label={`Keranjang Belanja (${cartCount} item)`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white hover:bg-accent-hover transition-colors cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-canvas bg-ink px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                {cartCount}
              </span>
            </button>
          ) : (
            <Link
              href="/"
              aria-label="Buka Katalog dan Keranjang"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md bg-accent text-white hover:bg-accent-hover transition-colors"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-canvas bg-ink px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                  {cartCount}
                </span>
              )}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-stroke bg-white text-ink hover:bg-surface transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Burger Menu Panel: Beranda, Katalog, Order, Admin, + Profil / Masuk & Daftar */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-hairline bg-canvas px-4 py-3 shadow-md">
          <nav aria-label="Menu Mobile" className="space-y-1">
            <a
              href="https://aturkata.my.id"
              target="_blank"
              rel="noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkStyle(false)}
            >
              <span>Beranda</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#71717a]" aria-hidden="true" />
            </a>
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkStyle(isCatalogActive)}
            >
              <span>Katalog</span>
            </Link>
            <Link
              href="/pesanan"
              onClick={() => setMobileMenuOpen(false)}
              className={mobileLinkStyle(isOrderActive)}
            >
              <span>Order</span>
            </Link>
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={mobileLinkStyle(isAdminActive)}
              >
                <span>Admin</span>
              </Link>
            )}
          </nav>

          <div className="mt-3 border-t border-hairline pt-3">
            {user ? (
              <div className="space-y-2">
                <div className="rounded-md border border-hairline bg-white px-3.5 py-2.5 text-xs">
                  <p className="font-semibold text-ink truncate">
                    {user.full_name}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted truncate">
                    {user.email}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-stroke bg-white px-3.5 py-2.5 text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
                    >
                      <User className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>Profil</span>
                    </button>
                  )}

                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onLogout();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth("login");
                  }}
                  className="inline-flex items-center justify-center rounded-md border border-stroke bg-white px-3.5 py-2.5 text-xs font-semibold text-ink hover:bg-surface cursor-pointer"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenAuth("register");
                  }}
                  className="inline-flex items-center justify-center rounded-md bg-accent px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover cursor-pointer"
                >
                  Daftar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
