import crypto from "crypto";
import type {
  AdminUserView,
  CatalogItem,
  FulfillmentStatus,
  InvoiceStatus,
  ManualPaymentAccount,
  Order,
  OrderItemSnapshot,
  PasswordResetRequest,
  PaymentLog,
  PaymentMethod,
  ResetRequestStatus,
  StoreSettings,
  UserRole,
  Voucher,
} from "@/types/catalog";
import {
  createSupabaseAdminClient,
  createSupabasePublicServerClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { evaluateVoucher } from "@/lib/voucher-engine";
import { normalizeWhatsappNumber, slugify } from "@/lib/format";
import { getDuitkuConfigStatus } from "@/lib/payments/duitku";

const DEFAULT_SETTINGS: StoreSettings = {
  store_name: "Katalog Aturkata",
  store_tagline: "Katalog Barang, Template Digital & Jasa Freelancer",
  wa_primary_number: "6281234567890",
  wa_confirmation_number: "",
  wa_confirmation_template:
    "Halo Admin, saya ingin konfirmasi pembayaran:\n\n• No. Invoice: {{invoice_number}}\n• Nama: {{customer_name}}\n• Item: {{items_summary}}\n• Total: {{total_amount}}\n• Status Bukti: {{proof_status}}\n\nMohon dicek ya, terima kasih!",
  invoice_expiry_hours: 24,
  manual_payment_accounts: [],
  duitku_enabled: false,
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(val?: string | null): boolean {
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

function enrichSettings(row: Record<string, unknown> | null): StoreSettings {
  const duitku = getDuitkuConfigStatus();
  const base = row
    ? {
        store_name: String(row.store_name || DEFAULT_SETTINGS.store_name),
        store_tagline: String(row.store_tagline || DEFAULT_SETTINGS.store_tagline),
        wa_primary_number: normalizeWhatsappNumber(
          String(row.wa_primary_number || DEFAULT_SETTINGS.wa_primary_number)
        ),
        wa_confirmation_number: normalizeWhatsappNumber(
          String(row.wa_confirmation_number || "")
        ),
        wa_confirmation_template: String(
          row.wa_confirmation_template || DEFAULT_SETTINGS.wa_confirmation_template
        ),
        invoice_expiry_hours: Number(
          row.invoice_expiry_hours ?? DEFAULT_SETTINGS.invoice_expiry_hours
        ),
        manual_payment_accounts: Array.isArray(row.manual_payment_accounts)
          ? (row.manual_payment_accounts as ManualPaymentAccount[])
          : [],
        duitku_enabled: Boolean(row.duitku_enabled),
      }
    : DEFAULT_SETTINGS;

  return {
    ...base,
    duitku_credentials_configured: duitku.configured,
    duitku_env: duitku.env,
  };
}

function normalizeItemRow(row: Record<string, unknown>): CatalogItem {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    category: String(row.category),
    item_type: row.item_type === "service" ? "service" : "goods",
    base_price: Number(row.base_price ?? 0),
    sale_price: Number(row.sale_price ?? 0),
    stock: row.stock === null || row.stock === undefined ? null : Number(row.stock),
    track_stock: Boolean(row.track_stock),
    is_active: Boolean(row.is_active),
    summary: String(row.summary ?? ""),
    description: String(row.description ?? ""),
    estimated_duration: row.estimated_duration ? String(row.estimated_duration) : null,
    image_url: row.image_url ? String(row.image_url) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeVoucherRow(row: Record<string, unknown>): Voucher {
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
    created_at: String(row.created_at),
  };
}

function normalizeOrderItemRow(row: Record<string, unknown>): OrderItemSnapshot {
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

function normalizePaymentLogRow(row: Record<string, unknown>): PaymentLog {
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

function normalizeOrderRow(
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

function normalizeResetRequestRow(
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

// ============================================================
// STORE SETTINGS & CATALOG (READS & WRITES)
// ============================================================

export async function fetchSupabaseSettings(): Promise<StoreSettings> {
  const client =
    createSupabaseAdminClient() || createSupabasePublicServerClient();
  if (!client) return enrichSettings(null);

  const { data } = await client
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return enrichSettings((data as Record<string, unknown> | null) ?? null);
}

export async function updateSupabaseSettings(
  patch: Partial<StoreSettings>
): Promise<{ settings?: StoreSettings; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const current = await fetchSupabaseSettings();
  const payload = {
    id: 1,
    store_name: (patch.store_name ?? current.store_name).trim() || "Katalog Aturkata",
    store_tagline: (patch.store_tagline ?? current.store_tagline).trim(),
    wa_primary_number: normalizeWhatsappNumber(
      patch.wa_primary_number ?? current.wa_primary_number
    ),
    wa_confirmation_number: normalizeWhatsappNumber(
      patch.wa_confirmation_number ?? current.wa_confirmation_number
    ),
    wa_confirmation_template:
      patch.wa_confirmation_template ?? current.wa_confirmation_template,
    invoice_expiry_hours: Math.max(
      1,
      Math.min(
        168,
        Math.floor(
          Number(patch.invoice_expiry_hours ?? current.invoice_expiry_hours)
        )
      )
    ),
    manual_payment_accounts: Array.isArray(patch.manual_payment_accounts)
      ? patch.manual_payment_accounts
      : current.manual_payment_accounts,
    duitku_enabled:
      typeof patch.duitku_enabled === "boolean"
        ? patch.duitku_enabled
        : current.duitku_enabled,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await client
    .from("store_settings")
    .upsert(payload)
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal menyimpan pengaturan toko ke Supabase.",
      status: 500,
    };
  }

  return { settings: enrichSettings(data as Record<string, unknown>) };
}

export async function fetchSupabaseCatalog(
  includeInactive = false
): Promise<{ items: CatalogItem[]; settings: StoreSettings; error?: string }> {
  const adminClient = createSupabaseAdminClient();
  const client = adminClient || createSupabasePublicServerClient();
  if (!client) {
    return { items: [], settings: enrichSettings(null) };
  }

  let query = client
    .from("items")
    .select("*")
    .order("created_at", { ascending: false });

  if (!includeInactive || !adminClient) {
    query = query.eq("is_active", true);
  }

  const [
    { data: itemsData, error: itemsErr },
    { data: settingsData },
  ] = await Promise.all([
    query,
    client.from("store_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  return {
    items:
      !itemsErr && Array.isArray(itemsData)
        ? itemsData.map((r) => normalizeItemRow(r as Record<string, unknown>))
        : [],
    settings: enrichSettings(
      (settingsData as Record<string, unknown> | null) ?? null
    ),
    ...(itemsErr ? { error: itemsErr.message } : {}),
  };
}

export async function upsertSupabaseItem(
  input: Partial<CatalogItem> & { name: string; category: string }
): Promise<{ item?: CatalogItem; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const cleanName = input.name.trim();
  const cleanCategory = input.category.trim();
  if (!cleanName || !cleanCategory) {
    return { error: "Nama dan kategori item wajib diisi.", status: 400 };
  }

  const imageUrl = input.image_url?.trim() || null;
  if (!isValidImageUrl(imageUrl)) {
    return {
      error:
        "URL gambar tidak valid. Gunakan https://, http://, atau path lokal /images/...",
      status: 400,
    };
  }

  const basePrice = Math.max(0, Math.round(Number(input.base_price ?? 0)));
  const salePrice = Math.max(0, Math.round(Number(input.sale_price ?? basePrice)));
  if (!Number.isFinite(basePrice) || !Number.isFinite(salePrice)) {
    return { error: "Harga tidak valid.", status: 400 };
  }

  const itemType = input.item_type === "service" ? "service" : "goods";
  const trackStock = itemType === "service" ? false : Boolean(input.track_stock);
  const stock = trackStock ? Math.max(0, Math.floor(Number(input.stock ?? 0))) : null;
  const isUpdate = isUuid(input.id);

  let slug = input.slug?.trim() || slugify(cleanName) || `item-${Date.now()}`;
  if (!isUpdate) {
    const { data: existingSlug } = await client
      .from("items")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
  }

  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    name: cleanName,
    category: cleanCategory,
    item_type: itemType,
    base_price: basePrice,
    sale_price: salePrice,
    track_stock: trackStock,
    stock,
    is_active: input.is_active !== false,
    summary: (input.summary || "").trim(),
    description: (input.description || "").trim(),
    estimated_duration:
      itemType === "service" ? input.estimated_duration?.trim() || null : null,
    image_url: imageUrl,
    updated_at: now,
  };

  if (isUpdate) {
    const { data, error } = await client
      .from("items")
      .update(payload)
      .eq("id", input.id!)
      .select("*")
      .single();

    if (error || !data) {
      return {
        error: error?.message || "Gagal memperbarui item di Supabase.",
        status: 500,
      };
    }
    return { item: normalizeItemRow(data as Record<string, unknown>) };
  }

  const { data, error } = await client
    .from("items")
    .insert({
      ...payload,
      slug,
      created_at: now,
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal menambah item ke Supabase.",
      status: 500,
    };
  }
  return { item: normalizeItemRow(data as Record<string, unknown>) };
}

export async function deleteSupabaseItem(
  id: string
): Promise<{ deleted?: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(id)) {
    return { error: "ID item tidak valid.", status: 400 };
  }

  const { error, count } = await client
    .from("items")
    .delete({ count: "exact" })
    .eq("id", id);

  if (error) {
    return { error: error.message, status: 500 };
  }
  if (count === 0) {
    return { error: "Item tidak ditemukan.", status: 404 };
  }
  return { deleted: true };
}

// ============================================================
// VOUCHERS (CRUD & VALIDATION)
// ============================================================

export async function listSupabaseVouchers(): Promise<{
  vouchers: Voucher[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { vouchers: [], error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("vouchers")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return { vouchers: [], error: error.message, status: 500 };
  return {
    vouchers: (data || []).map((r) =>
      normalizeVoucherRow(r as Record<string, unknown>)
    ),
  };
}

export async function findSupabaseVoucherByCode(
  code: string
): Promise<Voucher | null> {
  const client = createSupabaseAdminClient();
  if (!client) return null;
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;

  const { data } = await client
    .from("vouchers")
    .select("*")
    .eq("code", cleanCode)
    .maybeSingle();

  return data ? normalizeVoucherRow(data as Record<string, unknown>) : null;
}

export async function upsertSupabaseVoucher(
  input: Partial<Voucher> & { code: string }
): Promise<{ voucher?: Voucher; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const cleanCode = input.code.trim().toUpperCase();
  if (!cleanCode) {
    return { error: "Kode voucher wajib diisi.", status: 400 };
  }

  const discountType = input.discount_type === "fixed" ? "fixed" : "percentage";
  const discountValue = Number(input.discount_value ?? 0);
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return { error: "Nilai diskon harus lebih besar dari 0.", status: 400 };
  }
  if (discountType === "percentage" && discountValue > 100) {
    return { error: "Diskon persentase tidak boleh melebihi 100%.", status: 400 };
  }

  const scope =
    input.voucher_scope === "goods" ||
    input.voucher_scope === "service" ||
    input.voucher_scope === "specific_items"
      ? input.voucher_scope
      : "all";

  const payload: Record<string, unknown> = {
    code: cleanCode,
    discount_type: discountType,
    discount_value: discountValue,
    voucher_scope: scope,
    applicable_item_ids:
      scope === "specific_items" && Array.isArray(input.applicable_item_ids)
        ? input.applicable_item_ids
        : [],
    min_order_amount: Math.max(0, Math.round(Number(input.min_order_amount ?? 0))),
    usage_limit:
      input.usage_limit === null || input.usage_limit === undefined
        ? null
        : Math.max(0, Math.floor(Number(input.usage_limit))),
    expires_at: input.expires_at || null,
    is_active: input.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  if (isUuid(input.id)) {
    const { data, error } = await client
      .from("vouchers")
      .update(payload)
      .eq("id", input.id!)
      .select("*")
      .single();

    if (error || !data) {
      return {
        error: error?.message || "Gagal memperbarui voucher di Supabase.",
        status: 500,
      };
    }
    return { voucher: normalizeVoucherRow(data as Record<string, unknown>) };
  }

  const { data, error } = await client
    .from("vouchers")
    .insert({ ...payload, used_count: 0 })
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal membuat voucher di Supabase.",
      status: error?.code === "23505" ? 400 : 500,
    };
  }
  return { voucher: normalizeVoucherRow(data as Record<string, unknown>) };
}

export async function deleteSupabaseVoucher(
  id: string
): Promise<{ deleted?: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(id)) return { error: "ID voucher tidak valid.", status: 400 };

  const { error, count } = await client
    .from("vouchers")
    .delete({ count: "exact" })
    .eq("id", id);

  if (error) return { error: error.message, status: 500 };
  if (count === 0) return { error: "Voucher tidak ditemukan.", status: 404 };
  return { deleted: true };
}

// ============================================================
// ORDERS, ORDER ITEMS, PAYMENT LOGS & PROOFS
// ============================================================

async function hydrateOrders(
  orderRows: Array<Record<string, unknown>>,
  includeLogs = false
): Promise<Order[]> {
  if (orderRows.length === 0) return [];
  const client = createSupabaseAdminClient();
  if (!client) return [];

  const orderIds = orderRows.map((o) => String(o.id));
  const [{ data: itemRows }, logsResp] = await Promise.all([
    client.from("order_items").select("*").in("order_id", orderIds),
    includeLogs
      ? client
          .from("payment_logs")
          .select("*")
          .in("order_id", orderIds)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  const itemsByOrder = new Map<string, OrderItemSnapshot[]>();
  for (const raw of itemRows || []) {
    const snap = normalizeOrderItemRow(raw as Record<string, unknown>);
    const list = itemsByOrder.get(snap.order_id) || [];
    list.push(snap);
    itemsByOrder.set(snap.order_id, list);
  }

  const logsByOrder = new Map<string, PaymentLog[]>();
  if (includeLogs && Array.isArray(logsResp.data)) {
    for (const raw of logsResp.data) {
      const log = normalizePaymentLogRow(raw as Record<string, unknown>);
      const list = logsByOrder.get(log.order_id) || [];
      list.push(log);
      logsByOrder.set(log.order_id, list);
    }
  }

  return orderRows.map((row) => {
    const id = String(row.id);
    return normalizeOrderRow(
      row,
      itemsByOrder.get(id) || [],
      includeLogs ? logsByOrder.get(id) || [] : undefined
    );
  });
}

async function resolveProofSignedUrl(
  order: Order
): Promise<Order> {
  if (!order.payment_proof_path) return order;
  const client = createSupabaseAdminClient();
  if (!client) return order;

  const { data } = await client.storage
    .from("payment-proofs")
    .createSignedUrl(order.payment_proof_path, 3600);

  if (data?.signedUrl) {
    return { ...order, payment_proof_url: data.signedUrl };
  }
  return order;
}

export async function expireOverdueSupabaseOrders(): Promise<void> {
  const client = createSupabaseAdminClient();
  if (!client) return;

  const nowIso = new Date().toISOString();
  const { data: overdue } = await client
    .from("orders")
    .select("id")
    .eq("invoice_status", "unpaid")
    .lt("expires_at", nowIso);

  if (!overdue || overdue.length === 0) return;

  for (const row of overdue) {
    const orderId = String(row.id);
    const { data: oItems } = await client
      .from("order_items")
      .select("item_id, qty")
      .eq("order_id", orderId);

    for (const it of oItems || []) {
      if (it.item_id) {
        await client.rpc("restore_item_stock", {
          p_item_id: it.item_id,
          p_qty: Number(it.qty ?? 1),
        });
      }
    }

    await client
      .from("orders")
      .update({ invoice_status: "expired", updated_at: nowIso })
      .eq("id", orderId);

    await client.from("payment_logs").insert({
      order_id: orderId,
      event_type: "invoice_expired",
      actor: "system",
      note: "Invoice melewati batas waktu pembayaran dan stok dikembalikan.",
    });
  }
}

export async function listSupabaseOrders(): Promise<{
  orders: Order[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { orders: [], error: MISSING_SECRET_ERROR, status: 503 };

  await expireOverdueSupabaseOrders();

  const { data, error } = await client
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return { orders: [], error: error.message, status: 500 };
  const hydrated = await hydrateOrders(
    (data || []) as Array<Record<string, unknown>>,
    true
  );
  const withSigned = await Promise.all(hydrated.map(resolveProofSignedUrl));
  return { orders: withSigned };
}

export async function findSupabaseOrderByInvoice(
  invoiceNumber: string
): Promise<Order | null> {
  const client = createSupabaseAdminClient();
  if (!client) return null;

  await expireOverdueSupabaseOrders();

  const { data } = await client
    .from("orders")
    .select("*")
    .ilike("invoice_number", invoiceNumber.trim())
    .maybeSingle();

  if (!data) return null;
  const hydrated = await hydrateOrders([data as Record<string, unknown>], true);
  if (!hydrated[0]) return null;
  return resolveProofSignedUrl(hydrated[0]);
}

export async function createSupabaseOrder(params: {
  userId: string | null;
  customerName: string;
  customerWhatsapp: string;
  customerEmail: string;
  customerNotes: string | null;
  paymentMethod: PaymentMethod;
  voucherCode: string | null;
  cart: Array<{ itemId: string; qty: number }>;
}): Promise<{ order?: Order; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  if (!Array.isArray(params.cart) || params.cart.length === 0) {
    return { error: "Keranjang belanja kosong.", status: 400 };
  }

  const itemIds = params.cart.map((c) => c.itemId).filter(isUuid);
  if (itemIds.length === 0) {
    return { error: "Item keranjang tidak valid.", status: 400 };
  }

  const [{ data: rawItems }, settings] = await Promise.all([
    client.from("items").select("*").in("id", itemIds).eq("is_active", true),
    fetchSupabaseSettings(),
  ]);

  const activeItems = (rawItems || []).map((r) =>
    normalizeItemRow(r as Record<string, unknown>)
  );

  const lines: Array<{ item: CatalogItem; qty: number }> = [];
  for (const entry of params.cart) {
    const qty = Math.floor(Number(entry.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 999) {
      return { error: "Jumlah item tidak valid.", status: 400 };
    }
    const found = activeItems.find((i) => i.id === entry.itemId);
    if (!found) {
      return {
        error: "Ada item di keranjang yang sudah tidak tersedia.",
        status: 400,
      };
    }
    if (found.track_stock && (found.stock ?? 0) < qty) {
      return {
        error: `Stok "${found.name}" tidak mencukupi (tersisa ${found.stock ?? 0}).`,
        status: 400,
      };
    }
    lines.push({ item: found, qty });
  }

  let subtotalAmount = 0;
  let saleTotal = 0;
  for (const line of lines) {
    subtotalAmount += line.item.base_price * line.qty;
    saleTotal += line.item.sale_price * line.qty;
  }
  const itemDiscountAmount = Math.max(0, subtotalAmount - saleTotal);

  let appliedVoucher: Voucher | null = null;
  let voucherDiscountAmount = 0;
  if (params.voucherCode?.trim()) {
    const foundVoucher = await findSupabaseVoucherByCode(params.voucherCode);
    const evalRes = evaluateVoucher(
      foundVoucher ?? undefined,
      params.voucherCode,
      lines
    );
    if (!evalRes.valid) {
      return { error: evalRes.message, status: 400 };
    }
    appliedVoucher = foundVoucher;
    voucherDiscountAmount = evalRes.discountAmount;
  }

  const totalAmount = Math.max(0, saleTotal - voucherDiscountAmount);

  // Decrement tracked stock atomically using RPC
  const decremented: Array<{ id: string; qty: number }> = [];
  for (const line of lines) {
    if (!line.item.track_stock) continue;
    const { data: ok, error: rpcErr } = await client.rpc("decrement_item_stock", {
      p_item_id: line.item.id,
      p_qty: line.qty,
    });
    if (rpcErr || !ok) {
      // Rollback any previously decremented items
      for (const prev of decremented) {
        await client.rpc("restore_item_stock", {
          p_item_id: prev.id,
          p_qty: prev.qty,
        });
      }
      return {
        error: `Stok "${line.item.name}" tidak mencukupi.`,
        status: 400,
      };
    }
    decremented.push({ id: line.item.id, qty: line.qty });
  }

  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const invoiceNumber = `INV-${datePart}-${suffix}`;
  const accessToken = crypto.randomBytes(16).toString("hex");
  const expiresAt = new Date(
    now.getTime() + (settings.invoice_expiry_hours || 24) * 3600 * 1000
  ).toISOString();

  const { data: orderRow, error: ordErr } = await client
    .from("orders")
    .insert({
      invoice_number: invoiceNumber,
      access_token: accessToken,
      user_id: isUuid(params.userId) ? params.userId : null,
      customer_name: params.customerName.trim(),
      customer_whatsapp: normalizeWhatsappNumber(params.customerWhatsapp),
      customer_email: params.customerEmail.trim().toLowerCase(),
      customer_notes: params.customerNotes?.trim() || null,
      payment_method: params.paymentMethod,
      voucher_code: appliedVoucher?.code || null,
      subtotal_amount: subtotalAmount,
      item_discount_amount: itemDiscountAmount,
      voucher_discount_amount: voucherDiscountAmount,
      total_amount: totalAmount,
      invoice_status: "unpaid",
      fulfillment_status: "waiting_payment",
      expires_at: expiresAt,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .select("*")
    .single();

  if (ordErr || !orderRow) {
    for (const prev of decremented) {
      await client.rpc("restore_item_stock", {
        p_item_id: prev.id,
        p_qty: prev.qty,
      });
    }
    return {
      error: ordErr?.message || "Gagal menyimpan pesanan ke Supabase.",
      status: 500,
    };
  }

  const orderId = String(orderRow.id);
  const orderItemsPayload = lines.map((line) => ({
    order_id: orderId,
    item_id: line.item.id,
    item_type: line.item.item_type,
    item_name: line.item.name,
    qty: line.qty,
    base_unit_price: line.item.base_price,
    unit_price: line.item.sale_price,
    line_total: line.item.sale_price * line.qty,
  }));

  await client.from("order_items").insert(orderItemsPayload);
  await client.from("payment_logs").insert({
    order_id: orderId,
    event_type: "order_created",
    actor: params.userId ? `user:${params.userId}` : "guest",
    note: `Pesanan dibuat via checkout (${params.paymentMethod}).`,
  });

  if (appliedVoucher) {
    await client
      .from("vouchers")
      .update({ used_count: appliedVoucher.used_count + 1 })
      .eq("id", appliedVoucher.id);
  }

  const hydrated = await hydrateOrders([orderRow as Record<string, unknown>], true);
  return { order: hydrated[0] };
}

export async function attachSupabaseGatewayInfo(
  invoiceNumber: string,
  paymentUrl: string,
  reference: string
): Promise<Order | null> {
  const client = createSupabaseAdminClient();
  if (!client) return null;

  await client
    .from("orders")
    .update({
      payment_gateway_url: paymentUrl,
      payment_gateway_ref: reference,
      updated_at: new Date().toISOString(),
    })
    .ilike("invoice_number", invoiceNumber.trim());

  return findSupabaseOrderByInvoice(invoiceNumber);
}

export async function updateSupabaseOrderStatuses(params: {
  invoiceNumber: string;
  invoiceStatus?: InvoiceStatus;
  fulfillmentStatus?: FulfillmentStatus;
  actor: string;
  note?: string;
  idempotencyKey?: string;
}): Promise<{ order?: Order; duplicate?: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  if (params.idempotencyKey) {
    const { data: dupLog } = await client
      .from("payment_logs")
      .select("id")
      .eq("idempotency_key", params.idempotencyKey)
      .maybeSingle();
    if (dupLog) {
      const existingOrder = await findSupabaseOrderByInvoice(params.invoiceNumber);
      return { order: existingOrder ?? undefined, duplicate: true };
    }
  }

  const existing = await findSupabaseOrderByInvoice(params.invoiceNumber);
  if (!existing) {
    return { error: "Pesanan tidak ditemukan.", status: 404 };
  }

  const nextInvoice = params.invoiceStatus ?? existing.invoice_status;
  let nextFulfillment = params.fulfillmentStatus ?? existing.fulfillment_status;
  if (
    params.invoiceStatus === "paid" &&
    !params.fulfillmentStatus &&
    existing.fulfillment_status === "waiting_payment"
  ) {
    nextFulfillment = "in_progress";
  }

  // Restore stock if cancelling or expiring an unpaid order
  if (
    existing.invoice_status === "unpaid" &&
    (nextInvoice === "cancelled" || nextInvoice === "expired")
  ) {
    for (const it of existing.items) {
      if (it.item_id) {
        await client.rpc("restore_item_stock", {
          p_item_id: it.item_id,
          p_qty: it.qty,
        });
      }
    }
  }

  const nowIso = new Date().toISOString();
  const updateData: Record<string, unknown> = {
    invoice_status: nextInvoice,
    fulfillment_status: nextFulfillment,
    updated_at: nowIso,
  };
  if (nextInvoice === "paid" && !existing.paid_at) {
    updateData.paid_at = nowIso;
  }

  const { error } = await client
    .from("orders")
    .update(updateData)
    .eq("id", existing.id);

  if (error) return { error: error.message, status: 500 };

  await client.from("payment_logs").insert({
    order_id: existing.id,
    idempotency_key: params.idempotencyKey || null,
    event_type: "status_updated",
    actor: params.actor,
    note:
      params.note?.trim() ||
      `Invoice: ${nextInvoice}, Pengerjaan: ${nextFulfillment}.`,
  });

  const updated = await findSupabaseOrderByInvoice(params.invoiceNumber);
  return { order: updated ?? undefined };
}

export async function saveSupabasePaymentProof(params: {
  order: Order;
  fileBuffer: Buffer;
  mimeType: string;
  extension: string;
  uploadedBy: "customer" | "admin";
  actor: string;
}): Promise<{ order?: Order; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const storagePath = `${params.order.invoice_number}/${Date.now()}.${params.extension}`;
  const { error: uploadErr } = await client.storage
    .from("payment-proofs")
    .upload(storagePath, params.fileBuffer, {
      contentType: params.mimeType,
      upsert: true,
    });

  if (uploadErr) {
    return {
      error: `Gagal mengunggah bukti bayar ke Storage: ${uploadErr.message}`,
      status: 500,
    };
  }

  const { data: signedData } = await client.storage
    .from("payment-proofs")
    .createSignedUrl(storagePath, 3600);

  const nowIso = new Date().toISOString();
  const { error: updErr } = await client
    .from("orders")
    .update({
      payment_proof_path: storagePath,
      payment_proof_url: signedData?.signedUrl || null,
      payment_proof_uploaded_at: nowIso,
      payment_proof_uploaded_by: params.uploadedBy,
      updated_at: nowIso,
    })
    .eq("id", params.order.id);

  if (updErr) return { error: updErr.message, status: 500 };

  await client.from("payment_logs").insert({
    order_id: params.order.id,
    event_type: "proof_uploaded",
    actor: params.actor,
    note: `Bukti pembayaran diunggah oleh ${params.uploadedBy}.`,
  });

  const updated = await findSupabaseOrderByInvoice(params.order.invoice_number);
  return { order: updated ?? undefined };
}

// ============================================================
// PROFILES / USER MANAGEMENT
// ============================================================

export async function listSupabaseAdminUsers(): Promise<{
  users: AdminUserView[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { users: [], error: MISSING_SECRET_ERROR, status: 503 };

  const [{ data: authResp, error: authErr }, { data: profiles }, { data: orders }] =
    await Promise.all([
      client.auth.admin.listUsers({ perPage: 200 }),
      client.from("profiles").select("*"),
      client.from("orders").select("user_id"),
    ]);

  if (authErr) return { users: [], error: authErr.message, status: 500 };

  const profileMap = new Map<string, Record<string, unknown>>();
  for (const p of profiles || []) {
    profileMap.set(String(p.id), p as Record<string, unknown>);
  }

  const orderCountMap = new Map<string, number>();
  for (const o of orders || []) {
    if (!o.user_id) continue;
    const uid = String(o.user_id);
    orderCountMap.set(uid, (orderCountMap.get(uid) || 0) + 1);
  }

  const users: AdminUserView[] = (authResp?.users || []).map((u) => {
    const prof = profileMap.get(u.id);
    const provider =
      u.app_metadata?.provider === "google" ? "google" : "email";
    return {
      id: u.id,
      email: u.email || "",
      full_name: String(
        prof?.full_name ||
          u.user_metadata?.full_name ||
          u.user_metadata?.name ||
          (u.email ? u.email.split("@")[0] : "Pengguna")
      ),
      whatsapp: String(prof?.phone || u.user_metadata?.phone || ""),
      role: prof?.role === "admin" ? "admin" : "user",
      auth_provider: provider,
      has_password: provider === "email",
      orders_count: orderCountMap.get(u.id) || 0,
      created_at: u.created_at,
    };
  });

  users.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  return { users };
}

export async function adminCreateSupabaseUser(params: {
  fullName: string;
  email: string;
  whatsapp: string;
  role: UserRole;
  password: string;
}): Promise<{ user?: AdminUserView; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanPhone = normalizeWhatsappNumber(params.whatsapp || "");

  const { data, error } = await client.auth.admin.createUser({
    email: cleanEmail,
    password: params.password,
    email_confirm: true,
    user_metadata: {
      full_name: params.fullName.trim(),
      phone: cleanPhone,
    },
  });

  if (error || !data.user) {
    return { error: error?.message || "Gagal membuat akun.", status: 400 };
  }

  await client.from("profiles").upsert({
    id: data.user.id,
    full_name: params.fullName.trim(),
    phone: cleanPhone,
    role: params.role === "admin" ? "admin" : "user",
    updated_at: new Date().toISOString(),
  });

  return {
    user: {
      id: data.user.id,
      email: data.user.email || cleanEmail,
      full_name: params.fullName.trim(),
      whatsapp: cleanPhone,
      role: params.role === "admin" ? "admin" : "user",
      auth_provider: "email",
      has_password: true,
      orders_count: 0,
      created_at: data.user.created_at,
    },
  };
}

export async function adminUpdateSupabaseUser(params: {
  id: string;
  fullName?: string;
  email?: string;
  whatsapp?: string;
  role?: UserRole;
  newPassword?: string;
}): Promise<{ user?: AdminUserView; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(params.id)) return { error: "ID pengguna tidak valid.", status: 400 };

  const authPatch: Record<string, unknown> = {};
  if (params.email?.trim()) authPatch.email = params.email.trim().toLowerCase();
  if (params.newPassword) {
    if (params.newPassword.length < 6) {
      return { error: "Password baru minimal 6 karakter.", status: 400 };
    }
    authPatch.password = params.newPassword;
  }

  if (Object.keys(authPatch).length > 0) {
    const { error: authErr } = await client.auth.admin.updateUserById(
      params.id,
      authPatch
    );
    if (authErr) return { error: authErr.message, status: 400 };
  }

  const { data: existingProf } = await client
    .from("profiles")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  const nextProf = {
    id: params.id,
    full_name:
      params.fullName !== undefined
        ? params.fullName.trim()
        : String(existingProf?.full_name || ""),
    phone:
      params.whatsapp !== undefined
        ? normalizeWhatsappNumber(params.whatsapp)
        : String(existingProf?.phone || ""),
    role:
      params.role === "admin" || params.role === "user"
        ? params.role
        : existingProf?.role === "admin"
        ? "admin"
        : "user",
    updated_at: new Date().toISOString(),
  };

  await client.from("profiles").upsert(nextProf);

  const list = await listSupabaseAdminUsers();
  const updated = list.users.find((u) => u.id === params.id);
  return { user: updated };
}

export async function adminDeleteSupabaseUser(
  id: string,
  currentAdminId: string
): Promise<{ deleted?: boolean; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (id === currentAdminId) {
    return {
      error: "Anda tidak dapat menghapus akun admin yang sedang dipakai.",
      status: 400,
    };
  }
  if (!isUuid(id)) return { error: "ID pengguna tidak valid.", status: 400 };

  const { error } = await client.auth.admin.deleteUser(id);
  if (error) return { error: error.message, status: 400 };
  return { deleted: true };
}

// ============================================================
// PASSWORD RESET REQUESTS
// ============================================================

export async function listSupabaseResetRequests(): Promise<{
  requests: PasswordResetRequest[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client) return { requests: [], error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("password_reset_requests")
    .select("*")
    .order("requested_at", { ascending: false });

  if (error) return { requests: [], error: error.message, status: 500 };
  return {
    requests: (data || []).map((r) =>
      normalizeResetRequestRow(r as Record<string, unknown>)
    ),
  };
}

export async function createSupabaseResetRequest(params: {
  userId: string;
  email: string;
  name: string;
  whatsapp: string;
  note?: string;
}): Promise<{ request?: PasswordResetRequest; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("password_reset_requests")
    .insert({
      user_id: isUuid(params.userId) ? params.userId : null,
      user_email: params.email,
      user_name: params.name,
      user_whatsapp: params.whatsapp || "",
      note: params.note?.trim() || null,
      status: "pending",
    })
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal menyimpan permintaan reset password.",
      status: 500,
    };
  }
  return { request: normalizeResetRequestRow(data as Record<string, unknown>) };
}

export async function updateSupabaseResetRequestStatus(params: {
  id: string;
  status: ResetRequestStatus;
  newPassword?: string;
}): Promise<{ request?: PasswordResetRequest; error?: string; status?: number }> {
  const client = createSupabaseAdminClient();
  if (!client) return { error: MISSING_SECRET_ERROR, status: 503 };
  if (!isUuid(params.id)) return { error: "ID permintaan tidak valid.", status: 400 };

  const { data: existing } = await client
    .from("password_reset_requests")
    .select("*")
    .eq("id", params.id)
    .maybeSingle();

  if (!existing) {
    return { error: "Permintaan reset password tidak ditemukan.", status: 404 };
  }

  if (params.status === "resolved" && params.newPassword) {
    if (params.newPassword.length < 6) {
      return { error: "Password baru minimal 6 karakter.", status: 400 };
    }
    if (existing.user_id) {
      const { error: authErr } = await client.auth.admin.updateUserById(
        String(existing.user_id),
        { password: params.newPassword }
      );
      if (authErr) return { error: authErr.message, status: 400 };
    }
  }

  const { data, error } = await client
    .from("password_reset_requests")
    .update({
      status: params.status,
      resolved_at: params.status === "pending" ? null : new Date().toISOString(),
    })
    .eq("id", params.id)
    .select("*")
    .single();

  if (error || !data) {
    return {
      error: error?.message || "Gagal memperbarui status permintaan.",
      status: 500,
    };
  }
  return { request: normalizeResetRequestRow(data as Record<string, unknown>) };
}
