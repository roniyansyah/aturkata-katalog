"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { StoreSettings, UserSession } from "@/types/catalog";
import { Navbar } from "@/components/Navbar";
import { SiteFooter } from "@/components/SiteFooter";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import { AuthModal } from "@/components/AuthModal";
import { ProfileModal } from "@/components/ProfileModal";

interface PublicPageShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated?: string;
  children: (settings: StoreSettings | null) => ReactNode;
}

export function PublicPageShell({
  eyebrow,
  title,
  subtitle,
  lastUpdated,
  children,
}: PublicPageShellProps) {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [user, setUser] = useState<UserSession | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings")
        .then(
          (r) =>
            (r.ok ? r.json() : {}) as Promise<{ settings?: StoreSettings | null }>
        )
        .catch(() => ({ settings: null })),
      fetch("/api/auth")
        .then(
          (r) => (r.ok ? r.json() : {}) as Promise<{ user?: UserSession | null }>
        )
        .catch(() => ({ user: null })),
    ]).then(([settingsData, authData]) => {
      setSettings(settingsData.settings || null);
      setUser(authData.user || null);
    });
  }, []);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  }

  function openAuth(mode: "login" | "register" = "login") {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  const storeName = settings?.store_name || "Katalog Aturkata";

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Navbar
        storeName={storeName}
        user={user}
        onOpenAuth={openAuth}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Kembali ke Katalog</span>
        </Link>

        <header className="mt-5 border-b border-hairline pb-6 sm:pb-8">
          <p className="text-xs font-medium tracking-wide text-accent">
            {eyebrow}
          </p>
          <h1
            className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-4xl"
            style={{ textWrap: "balance" }}
          >
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            {subtitle}
          </p>
          {lastUpdated && (
            <p className="mt-4 font-mono text-[11px] text-[#71717a]">
              Terakhir diperbarui: {lastUpdated}
            </p>
          )}
        </header>

        <div className="mt-8">{children(settings)}</div>
      </main>

      <SiteFooter storeName={storeName} />

      <FloatingWhatsApp
        phoneNumber={settings?.wa_primary_number}
        storeName={storeName}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => setUser(u)}
      />

      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
        onLogout={handleLogout}
        onUserUpdate={(u) => setUser(u)}
      />
    </div>
  );
}
