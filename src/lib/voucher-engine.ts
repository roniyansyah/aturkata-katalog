import type {
  CatalogItem,
  Voucher,
  VoucherEvaluationResult,
} from "@/types/catalog";
import { formatRupiah, getScopeLabel } from "@/lib/format";

export interface CartLineForPricing {
  item: CatalogItem;
  qty: number;
}

export function evaluateVoucher(
  voucher: Voucher | undefined,
  rawCode: string,
  lines: CartLineForPricing[]
): VoucherEvaluationResult {
  const code = rawCode.trim().toUpperCase();

  if (!code) {
    return {
      valid: false,
      code: "",
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: "all",
      scopeLabel: "Semua Item",
      message: "Masukkan kode voucher terlebih dahulu.",
    };
  }

  if (!voucher) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: "all",
      scopeLabel: "Semua Item",
      message: `Kode voucher "${code}" tidak ditemukan.`,
    };
  }

  const scopeLabel = getScopeLabel(voucher.voucher_scope);

  if (!voucher.is_active) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: voucher.voucher_scope,
      scopeLabel,
      message: `Voucher "${code}" sedang tidak aktif.`,
    };
  }

  if (voucher.expires_at && new Date(voucher.expires_at).getTime() < Date.now()) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: voucher.voucher_scope,
      scopeLabel,
      message: `Voucher "${code}" sudah kedaluwarsa.`,
    };
  }

  if (
    voucher.usage_limit !== null &&
    voucher.used_count >= voucher.usage_limit
  ) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: voucher.voucher_scope,
      scopeLabel,
      message: `Kuota pemakaian voucher "${code}" sudah habis.`,
    };
  }

  const eligibleLines = lines.filter((line) => {
    if (voucher.voucher_scope === "all") return true;
    if (voucher.voucher_scope === "goods") return line.item.item_type === "goods";
    if (voucher.voucher_scope === "service") return line.item.item_type === "service";
    if (voucher.voucher_scope === "specific_items") {
      return voucher.applicable_item_ids.includes(line.item.id);
    }
    return false;
  });

  if (eligibleLines.length === 0) {
    let reason = "Keranjang tidak memiliki item yang memenuhi syarat voucher ini.";
    if (voucher.voucher_scope === "goods") {
      reason = "Voucher ini hanya berlaku untuk produk Barang.";
    } else if (voucher.voucher_scope === "service") {
      reason = "Voucher ini hanya berlaku untuk layanan Jasa.";
    } else if (voucher.voucher_scope === "specific_items") {
      reason = "Voucher ini hanya berlaku untuk item pilihan tertentu.";
    }

    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal: 0,
      scope: voucher.voucher_scope,
      scopeLabel,
      message: reason,
    };
  }

  const eligibleSubtotal = eligibleLines.reduce(
    (sum, line) => sum + line.item.sale_price * line.qty,
    0
  );

  if (eligibleSubtotal < voucher.min_order_amount) {
    return {
      valid: false,
      code,
      discountAmount: 0,
      eligibleSubtotal,
      scope: voucher.voucher_scope,
      scopeLabel,
      message: `Minimal belanja item (${scopeLabel}) sebesar ${formatRupiah(
        voucher.min_order_amount
      )} belum terpenuhi.`,
    };
  }

  let discountAmount = 0;
  if (voucher.discount_type === "percentage") {
    discountAmount = Math.round((eligibleSubtotal * voucher.discount_value) / 100);
  } else {
    discountAmount = Math.min(eligibleSubtotal, Math.round(voucher.discount_value));
  }

  discountAmount = Math.max(0, Math.min(eligibleSubtotal, discountAmount));

  return {
    valid: true,
    code,
    discountAmount,
    eligibleSubtotal,
    scope: voucher.voucher_scope,
    scopeLabel,
    message: `Voucher ${code} (${scopeLabel}) berhasil diterapkan: hemat ${formatRupiah(
      discountAmount
    )}.`,
  };
}
