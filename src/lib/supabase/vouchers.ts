import type { PublicVoucher, Voucher } from "@/types/catalog";
import {
  createSupabaseAdminClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { isUuid, normalizeVoucherRow } from "@/lib/supabase/shared";

export async function listSupabaseVouchers(): Promise<{
  vouchers: Voucher[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client)
    return { vouchers: [], error: MISSING_SECRET_ERROR, status: 503 };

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

export async function listPublicSupabaseVouchers(): Promise<{
  vouchers: PublicVoucher[];
  error?: string;
  status?: number;
}> {
  const client = createSupabaseAdminClient();
  if (!client)
    return { vouchers: [], error: MISSING_SECRET_ERROR, status: 503 };

  const { data, error } = await client
    .from("vouchers")
    .select("*")
    .eq("is_active", true)
    .eq("is_public", true)
    .order("created_at", { ascending: false });

  if (error) return { vouchers: [], error: error.message, status: 500 };

  const now = Date.now();
  const vouchers: PublicVoucher[] = (data || [])
    .map((r) => normalizeVoucherRow(r as Record<string, unknown>))
    .filter((v) => {
      if (!v.is_active || !v.is_public) return false;
      if (v.expires_at && new Date(v.expires_at).getTime() < now) return false;
      if (v.usage_limit !== null && v.used_count >= v.usage_limit) return false;
      return true;
    })
    .map((v) => ({
      code: v.code,
      discount_type: v.discount_type,
      discount_value: v.discount_value,
      voucher_scope: v.voucher_scope,
      applicable_item_ids: v.applicable_item_ids,
      min_order_amount: v.min_order_amount,
      expires_at: v.expires_at,
    }));

  return { vouchers };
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
    return {
      error: "Diskon persentase tidak boleh melebihi 100%.",
      status: 400,
    };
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
    is_public: Boolean(input.is_public),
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
