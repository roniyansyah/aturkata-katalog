import type { Order, StoreSettings, VoucherScope } from "@/types/catalog";

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function getDiscountPercent(basePrice: number, salePrice: number): number {
  if (basePrice <= 0 || salePrice >= basePrice) return 0;
  return Math.round(((basePrice - salePrice) / basePrice) * 100);
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function isValidWhatsappNumber(raw: string): boolean {
  const normalized = normalizeWhatsappNumber(raw);
  return /^628\d{7,13}$/.test(normalized) || /^\d{10,15}$/.test(normalized);
}

export function getScopeLabel(scope: VoucherScope): string {
  switch (scope) {
    case "all":
      return "Semua Item";
    case "goods":
      return "Khusus Barang";
    case "service":
      return "Khusus Jasa";
    case "specific_items":
      return "Item Tertentu";
  }
}

export function getProofStatusLabel(order: Order): string {
  if (order.invoice_status === "paid") {
    return "Terverifikasi Lunas";
  }
  if (order.payment_proof_url) {
    return "Menunggu Verifikasi";
  }
  return "Belum Diunggah";
}

export function getTargetConfirmationWhatsapp(settings: StoreSettings): string {
  const dedicated = normalizeWhatsappNumber(settings.wa_confirmation_number || "");
  if (dedicated) return dedicated;
  return normalizeWhatsappNumber(settings.wa_primary_number || "");
}

export function buildWhatsappConfirmationText(
  order: Order,
  settings: StoreSettings
): string {
  const itemsSummary = order.items
    .map((it) => `${it.item_name} (${it.qty}x)`)
    .join(", ");
  const proofStatus = getProofStatusLabel(order);

  const template =
    settings.wa_confirmation_template?.trim() ||
    `Halo Admin, saya ingin konfirmasi pembayaran:\n\n• No. Invoice: {{invoice_number}}\n• Nama: {{customer_name}}\n• Item: {{items_summary}}\n• Total: {{total_amount}}\n• Status Bukti: {{proof_status}}\n\nMohon dicek ya, terima kasih!`;

  return template
    .replaceAll("{{invoice_number}}", order.invoice_number)
    .replaceAll("{{customer_name}}", order.customer_name)
    .replaceAll("{{items_summary}}", itemsSummary)
    .replaceAll("{{total_amount}}", formatRupiah(order.total_amount))
    .replaceAll("{{proof_status}}", proofStatus);
}

export function buildWhatsappConfirmationUrl(
  order: Order,
  settings: StoreSettings
): string {
  const targetWa = getTargetConfirmationWhatsapp(settings);
  const message = buildWhatsappConfirmationText(order, settings);
  return `https://wa.me/${targetWa}?text=${encodeURIComponent(message)}`;
}

export function formatDateId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
