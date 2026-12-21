import type {
  CatalogItem,
  FulfillmentStatus,
  InvoiceStatus,
  ManualPaymentAccount,
  Order,
  OrderItemSnapshot,
  PasswordResetRequest,
  PaymentLog,
  ResetRequestStatus,
  StoreSettings,
  Voucher,
} from "@/types/catalog";
import { normalizeWhatsappNumber } from "@/lib/format";
import { getDuitkuConfigStatus } from "@/lib/payments/duitku";
import {
  DEFAULT_THEME_COLORS,
  normalizeThemeColors,
} from "@/lib/theme";

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: "Katalog Aturkata",
  store_tagline: "Katalog Barang, Template Digital & Jasa Freelancer",
  wa_primary_number: "6281234567890",
  wa_confirmation_number: "",
  wa_confirmation_template:
    "Halo Admin, saya ingin konfirmasi pembayaran:\n\n• No. Invoice: {{invoice_number}}\n• Nama: {{customer_name}}\n• Item: {{items_summary}}\n• Total: {{total_amount}}\n• Status Bukti: {{proof_status}}\n\nMohon dicek ya, terima kasih!",
  support_email: "admin@aturkata.my.id",
  invoice_expiry_hours: 24,
  catalog_page_size: 5,
  manual_payment_accounts: [],
  duitku_enabled: false,
  theme_colors: DEFAULT_THEME_COLORS,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(val?: string | null): boolean {
  return Boolean(val && UUID_REGEX.test(val));
}

export function isValidImageUrl(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function enrichSettings(
  row: Record<string, unknown> | null
): StoreSettings {
  const duitku = getDuitkuConfigStatus();
  const base = row
    ? {
        store_name: String(row.store_name || DEFAULT_SETTINGS.store_name),
        store_tagline: String(
          row.store_tagline || DEFAULT_SETTINGS.store_tagline
        ),
        wa_primary_number: normalizeWhatsappNumber(
          String(row.wa_primary_number || DEFAULT_SETTINGS.wa_primary_number)
        ),
        wa_confirmation_number: normalizeWhatsappNumber(
          String(row.wa_confirmation_number || "")
        ),
        wa_confirmation_template: String(
          row.wa_confirmation_template ||
            DEFAULT_SETTINGS.wa_confirmation_template
        ),
        support_email: String(
          row.support_email ||
            DEFAULT_SETTINGS.support_email ||
            "admin@aturkata.my.id"
        ).trim(),
        invoice_expiry_hours: Number(
          row.invoice_expiry_hours ?? DEFAULT_SETTINGS.invoice_expiry_hours
        ),
        catalog_page_size: (() => {
          const raw = Number(row.catalog_page_size ?? DEFAULT_SETTINGS.catalog_page_size ?? 5);
          if (!Number.isFinite(raw)) return 5;
          return Math.max(1, Math.min(50, Math.floor(raw)));
        })(),
        manual_payment_accounts: Array.isArray(row.manual_payment_accounts)
          ? (row.manual_payment_accounts as ManualPaymentAccount[])
          : [],
        duitku_enabled: Boolean(row.duitku_enabled),
        theme_colors: normalizeThemeColors(row.theme_colors),
      }
    : DEFAULT_SETTINGS;

  return {
    ...base,
    duitku_credentials_configured: duitku.configured,
    duitku_env: duitku.env,
  };
}

export function normalizeItemRow(row: Record<string, unknown>): CatalogItem {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    item_type: row.item_type === "service" ? "service" : "goods",
    base_price: Number(row.base_price ?? 0),
    sale_price: Number(row.sale_price ?? 0),
    stock:
      row.stock === null || row.stock === undefined ? null : Number(row.stock),
    track_stock: Boolean(row.track_stock),
    is_active: Boolean(row.is_active),
    summary: String(row.summary ?? ""),
    description: String(row.description ?? ""),
    estimated_duration: row.estimated_duration
      ? String(row.estimated_duration)
      : null,
    image_url: row.image_url ? String(row.image_url) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function normalizeVoucherRow(row: Record<string, unknown>): Voucher {
  return {
    id: String(row.id),
    code: String(row.code),
    discount_type: row.discount_type === "fixed" ? "fixed" : "percentage",
    discount_value: Number(row.discount_value ?? 0),
    voucher_scope:
      row.voucher_scope === "goods" ||
      row.voucher_scope === "service" ||
      row.voucher_scope === "specific_items"
        ? row.voucher_scope
        : "all",
    applicable_item_ids: Array.isArray(row.applicable_item_ids)
      ? (row.applicable_item_ids as string[])
      : [],
    min_order_amount: Number(row.min_order_amount ?? 0),
    usage_limit:
      row.usage_limit === null || row.usage_limit === undefined
        ? null
        : Number(row.usage_limit),
    used_count: Number(row.used_count ?? 0),
    expires_at: row.expires_at ? String(row.expires_at) : null,
    is_active: Boolean(row.is_active),
    is_public: Boolean(row.is_public),
    created_at: String(row.created_at),
  };
}

export function normalizeOrderItemRow(
  row: Record<string, unknown>
): OrderItemSnapshot {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    item_id: row.item_id ? String(row.item_id) : null,
    item_type: row.item_type === "service" ? "service" : "goods",
    item_name: String(row.item_name),
    qty: Number(row.qty ?? 1),
    base_unit_price: Number(row.base_unit_price ?? 0),
    unit_price: Number(row.unit_price ?? 0),
    line_total: Number(row.line_total ?? 0),
  };
}

export function normalizePaymentLogRow(
  row: Record<string, unknown>
): PaymentLog {
  return {
    id: String(row.id),
    order_id: String(row.order_id),
    idempotency_key: row.idempotency_key ? String(row.idempotency_key) : null,
    event_type: String(row.event_type),
    actor: String(row.actor),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at),
  };
}

export function normalizeOrderRow(
  row: Record<string, unknown>,
  items: OrderItemSnapshot[] = [],
  logs?: PaymentLog[]
): Order {
  return {
    id: String(row.id),
    invoice_number: String(row.invoice_number),
    access_token: String(row.access_token),
    user_id: row.user_id ? String(row.user_id) : null,
    customer_name: String(row.customer_name),
    customer_whatsapp: String(row.customer_whatsapp),
    customer_email: row.customer_email ? String(row.customer_email) : null,
    customer_notes: row.customer_notes ? String(row.customer_notes) : null,
    payment_method: row.payment_method === "duitku" ? "duitku" : "manual",
    payment_gateway_url: row.payment_gateway_url
      ? String(row.payment_gateway_url)
      : null,
    payment_gateway_ref: row.payment_gateway_ref
      ? String(row.payment_gateway_ref)
      : null,
    payment_proof_path: row.payment_proof_path
      ? String(row.payment_proof_path)
      : null,
    payment_proof_url: row.payment_proof_url
      ? String(row.payment_proof_url)
      : null,
    payment_proof_uploaded_at: row.payment_proof_uploaded_at
      ? String(row.payment_proof_uploaded_at)
      : null,
    payment_proof_uploaded_by:
      row.payment_proof_uploaded_by === "admin"
        ? "admin"
        : row.payment_proof_uploaded_by === "customer"
        ? "customer"
        : null,
    voucher_code: row.voucher_code ? String(row.voucher_code) : null,
    subtotal_amount: Number(row.subtotal_amount ?? 0),
    item_discount_amount: Number(row.item_discount_amount ?? 0),
    voucher_discount_amount: Number(row.voucher_discount_amount ?? 0),
    total_amount: Number(row.total_amount ?? 0),
    invoice_status: (row.invoice_status as InvoiceStatus) || "unpaid",
    fulfillment_status:
      (row.fulfillment_status as FulfillmentStatus) || "waiting_payment",
    expires_at: String(row.expires_at),
    paid_at: row.paid_at ? String(row.paid_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    items,
    ...(logs ? { logs } : {}),
  };
}

export function normalizeResetRequestRow(
  row: Record<string, unknown>
): PasswordResetRequest {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : "",
    user_email: String(row.user_email),
    user_name: String(row.user_name),
    user_whatsapp: String(row.user_whatsapp ?? ""),
    note: row.note ? String(row.note) : null,
    status: (row.status as ResetRequestStatus) || "pending",
    requested_at: String(row.requested_at),
    resolved_at: row.resolved_at ? String(row.resolved_at) : null,
  };
}
