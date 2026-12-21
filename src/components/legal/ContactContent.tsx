"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Mail,
  MessageCircle,
  Globe,
  Clock,
  MapPin,
  ArrowRight,
  Send,
} from "lucide-react";
import type { StoreSettings } from "@/types/catalog";
import { normalizeWhatsappNumber } from "@/lib/format";
import { PublicPageShell } from "@/components/legal/PublicPageShell";

const DEFAULT_SUPPORT_EMAIL = "admin@aturkata.my.id";

function formatDisplayWa(raw: string): string {
  const digits = normalizeWhatsappNumber(raw);
  if (!digits) return "-";
  return `+${digits}`;
}

function ContactBody({ settings }: { settings: StoreSettings | null }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("Pertanyaan Produk / Jasa");
  const [invoiceRef, setInvoiceRef] = useState("");
  const [message, setMessage] = useState("");

  const storeName = settings?.store_name || "Katalog Aturkata";
  const supportEmail =
    settings?.support_email?.trim() || DEFAULT_SUPPORT_EMAIL;
  const waPrimary = normalizeWhatsappNumber(
    settings?.wa_primary_number || "6281234567890"
  );
  const waConfirm = normalizeWhatsappNumber(
    settings?.wa_confirmation_number || settings?.wa_primary_number || "6281234567890"
  );

  const composedWaUrl = useMemo(() => {
    const lines = [
      `Halo Admin ${storeName},`,
      `Topik: ${topic}`,
      name.trim() ? `Nama: ${name.trim()}` : "",
      email.trim() ? `Email: ${email.trim()}` : "",
      invoiceRef.trim() ? `No. Invoice: ${invoiceRef.trim()}` : "",
      "",
      message.trim() || "Saya ingin bertanya mengenai layanan di katalog.",
    ].filter(Boolean);
    return `https://wa.me/${waPrimary}?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [storeName, topic, name, email, invoiceRef, message, waPrimary]);

  const composedMailto = useMemo(() => {
    const subject = `[${storeName}] ${topic}${
      invoiceRef.trim() ? ` - ${invoiceRef.trim()}` : ""
    }`;
    const body = [
      name.trim() ? `Nama: ${name.trim()}` : "",
      email.trim() ? `Email: ${email.trim()}` : "",
      invoiceRef.trim() ? `No. Invoice: ${invoiceRef.trim()}` : "",
      "",
      message.trim() || "Halo Admin, saya ingin menghubungi tim Aturkata.",
    ].filter(Boolean);
    return `mailto:${supportEmail}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body.join("\n"))}`;
  }, [storeName, supportEmail, topic, invoiceRef, name, email, message]);

  return (
    <div className="space-y-8">
      {/* Info Cards */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-[#e4e2dc] bg-white p-5">
          <div className="flex items-center gap-2 text-[#14532d]">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#18181b]">
              WhatsApp Layanan Utama
            </h2>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-[#18181b] tabular-nums">
            {formatDisplayWa(waPrimary)}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
            Konsultasi produk digital, barang fisik, estimasi pengerjaan jasa,
            dan pertanyaan umum.
          </p>
          <a
            href={`https://wa.me/${waPrimary}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#14532d] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
          >
            <span>Chat WhatsApp</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="rounded-lg border border-[#e4e2dc] bg-white p-5">
          <div className="flex items-center gap-2 text-[#14532d]">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#18181b]">
              WhatsApp Konfirmasi Pembayaran
            </h2>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-[#18181b] tabular-nums">
            {formatDisplayWa(waConfirm)}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
            Khusus konfirmasi transfer manual, verifikasi bukti pembayaran, dan
            kendala invoice.
          </p>
          <a
            href={`https://wa.me/${waConfirm}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3.5 py-2 text-xs font-semibold text-[#18181b] transition-colors hover:bg-[#f3f2ee]"
          >
            <span>Konfirmasi Pembayaran</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="rounded-lg border border-[#e4e2dc] bg-white p-5">
          <div className="flex items-center gap-2 text-[#14532d]">
            <Mail className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#18181b]">
              Email Resmi & Privasi Data
            </h2>
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-[#18181b] break-all">
            {supportEmail}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
            Untuk permintaan faktur resmi, kerja sama, pertanyaan privasi akun
            Google/email, atau permintaan penghapusan data pribadi.
          </p>
          <a
            href={`mailto:${supportEmail}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3.5 py-2 text-xs font-semibold text-[#18181b] transition-colors hover:bg-[#f3f2ee]"
          >
            <span>Kirim Email</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="rounded-lg border border-[#e4e2dc] bg-white p-5">
          <div className="flex items-center gap-2 text-[#14532d]">
            <Globe className="h-4 w-4" aria-hidden="true" />
            <h2 className="font-display text-sm font-semibold text-[#18181b]">
              Identitas Usaha & Operasional
            </h2>
          </div>
          <dl className="mt-2 space-y-2 text-xs text-[#52525b]">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717a]" aria-hidden="true" />
              <span>Aturkata Studio ({storeName}) · Indonesia</span>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717a]" aria-hidden="true" />
              <span>Senin – Sabtu, 09.00 – 17.00 WIB (Libur hari Minggu & hari besar)</span>
            </div>
            <div className="flex items-start gap-2">
              <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717a]" aria-hidden="true" />
              <span className="break-all">
                <a
                  href="https://aturkata.my.id"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#14532d] hover:underline"
                >
                  aturkata.my.id
                </a>{" "}
                · katalog.aturkata.my.id
              </span>
            </div>
          </dl>
        </div>
      </section>

      {/* Quick Message Composer */}
      <section className="rounded-lg border border-[#e4e2dc] bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-semibold text-[#18181b]">
          Kirim Pesan Cepat
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[#52525b]">
          Isi rincian di bawah untuk menyiapkan pesan langsung ke WhatsApp atau
          aplikasi email Anda. Rata-rata waktu respons kami maksimal 1×24 jam
          kerja.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="contact-name"
              className="block text-xs font-medium text-[#18181b]"
            >
              Nama Lengkap
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Anda"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-sm text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="contact-email"
              className="block text-xs font-medium text-[#18181b]"
            >
              Email
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-sm text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="contact-topic"
              className="block text-xs font-medium text-[#18181b]"
            >
              Topik Pesan
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-sm text-[#18181b] focus:border-[#14532d] focus:bg-white focus:outline-none"
            >
              <option>Pertanyaan Produk / Jasa</option>
              <option>Konfirmasi & Kendala Pembayaran</option>
              <option>Permintaan Refund / Pembatalan</option>
              <option>Bantuan Akun & Reset Password</option>
              <option>Permintaan Penghapusan Data Pribadi</option>
              <option>Kerja Sama / Lainnya</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="contact-invoice"
              className="block text-xs font-medium text-[#18181b]"
            >
              No. Invoice (Opsional)
            </label>
            <input
              id="contact-invoice"
              type="text"
              value={invoiceRef}
              onChange={(e) => setInvoiceRef(e.target.value)}
              placeholder="Contoh: INV-20261210-4821"
              className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 font-mono text-sm text-[#18181b] placeholder:font-sans placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="contact-message"
            className="block text-xs font-medium text-[#18181b]"
          >
            Pesan Anda
          </label>
          <textarea
            id="contact-message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tuliskan pertanyaan atau kebutuhan Anda secara singkat dan jelas..."
            className="mt-1 w-full rounded-md border border-[#d4d2cb] bg-[#fafaf8] px-3 py-2 text-sm text-[#18181b] placeholder:text-[#71717a] focus:border-[#14532d] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <a
            href={composedWaUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#14532d] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534]"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kirim via WhatsApp</span>
          </a>
          <a
            href={composedMailto}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-[#d4d2cb] bg-white px-4 py-2.5 text-xs font-semibold text-[#18181b] transition-colors hover:bg-[#f3f2ee]"
          >
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kirim via Email</span>
          </a>
        </div>
      </section>

      {/* Shortcut to Order & Policies */}
      <section className="rounded-lg border border-[#e4e2dc] bg-[#f3f2ee] p-5 text-xs leading-relaxed text-[#52525b]">
        <p className="font-semibold text-[#18181b]">
          Mencari status pesanan yang sudah dibuat?
        </p>
        <p className="mt-1">
          Anda dapat mengecek status pembayaran dan mengunduh invoice melalui
          halaman{" "}
          <Link href="/pesanan" className="font-medium text-[#14532d] underline">
            Order / Cek Pesanan
          </Link>
          . Baca juga{" "}
          <Link
            href="/privacy-policy"
            className="font-medium text-[#14532d] underline"
          >
            Privacy Policy
          </Link>{" "}
          dan{" "}
          <Link
            href="/terms-of-service"
            className="font-medium text-[#14532d] underline"
          >
            Terms of Service
          </Link>{" "}
          kami.
        </p>
      </section>
    </div>
  );
}

export function ContactContent() {
  return (
    <PublicPageShell
      eyebrow="Dukungan Pelanggan · Identitas Usaha"
      title="Contact"
      subtitle="Hubungi tim Katalog Aturkata untuk pertanyaan produk, layanan jasa, konfirmasi pembayaran, kendala akun, maupun permintaan terkait data pribadi."
      lastUpdated="20 Desember 2026"
    >
      {(settings) => <ContactBody settings={settings} />}
    </PublicPageShell>
  );
}
