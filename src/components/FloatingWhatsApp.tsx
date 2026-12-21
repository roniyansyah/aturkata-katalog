"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { normalizeWhatsappNumber } from "@/lib/format";

interface FloatingWhatsAppProps {
  phoneNumber?: string | null;
  storeName?: string;
}

const QUICK_TOPICS = [
  "Saya ingin bertanya tentang produk di katalog.",
  "Saya tertarik memesan layanan jasa kreatif.",
  "Saya ingin menanyakan status pesanan / invoice.",
];

export function FloatingWhatsApp({
  phoneNumber,
  storeName = "Katalog Aturkata",
}: FloatingWhatsAppProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const cleanNumber = useMemo(
    () => normalizeWhatsappNumber(phoneNumber || ""),
    [phoneNumber]
  );

  useEffect(() => {
    if (!open) return;

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open]);

  if (!cleanNumber) return null;

  const trimmed = message.trim();
  const composedText = trimmed
    ? `Halo ${storeName},\n\n${trimmed}`
    : `Halo ${storeName}, saya ingin konsultasi mengenai katalog produk/jasa Anda.`;
  const waHref = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(
    composedText
  )}`;

  return (
    <div
      ref={containerRef}
      className="no-print fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2.5 sm:bottom-6 sm:right-6"
    >
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Panel WhatsApp"
          className="w-[calc(100vw-2rem)] max-w-xs overflow-hidden rounded-xl border border-[#e4e2dc] bg-[#fafaf8] shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3 bg-[#14532d] px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold leading-tight truncate">
                {storeName}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-100">
                Tuliskan kebutuhan Anda, lanjut ke WhatsApp
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup panel WhatsApp"
              className="rounded-md p-1 text-emerald-100 hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3 p-4">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_TOPICS.map((topic, idx) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setMessage(topic)}
                  className="rounded-md border border-[#d4d2cb] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3f3f46] hover:border-[#14532d] hover:text-[#14532d] transition-colors cursor-pointer"
                >
                  {idx === 0
                    ? "Tanya produk"
                    : idx === 1
                    ? "Pesan jasa"
                    : "Cek pesanan"}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="floating-wa-message"
                className="block text-[11px] font-semibold text-[#18181b]"
              >
                Pesan / Kebutuhan Anda
              </label>
              <textarea
                id="floating-wa-message"
                ref={inputRef}
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Contoh: Halo, saya butuh jasa desain landing page untuk bulan ini..."
                className="mt-1 w-full resize-none rounded-md border border-[#d4d2cb] bg-white px-3 py-2 text-xs leading-relaxed text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:outline-none"
              />
            </div>

            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] transition-colors"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kirim ke WhatsApp</span>
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? "Tutup chat WhatsApp" : "Hubungi via WhatsApp"}
        className="inline-flex items-center gap-2 rounded-full bg-[#14532d] px-4 py-3 text-xs font-semibold text-white shadow-lg ring-1 ring-black/5 hover:bg-[#166534] active:scale-[0.98] transition-all cursor-pointer"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {open ? "Tutup" : "Chat WhatsApp"}
        </span>
      </button>
    </div>
  );
}
