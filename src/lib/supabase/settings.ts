import type { StoreSettings } from "@/types/catalog";
import {
  createSupabaseAdminClient,
  createSupabasePublicServerClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { normalizeWhatsappNumber } from "@/lib/format";
import { enrichSettings } from "@/lib/supabase/shared";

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
  const rawPageSize = Number(
    patch.catalog_page_size ?? current.catalog_page_size ?? 5
  );
  const catalogPageSize = Number.isFinite(rawPageSize)
    ? Math.max(1, Math.min(50, Math.floor(rawPageSize)))
    : 5;

  const payload = {
    id: 1,
    store_name:
      (patch.store_name ?? current.store_name).trim() || "Katalog Aturkata",
    store_tagline: (patch.store_tagline ?? current.store_tagline).trim(),
    wa_primary_number: normalizeWhatsappNumber(
      patch.wa_primary_number ?? current.wa_primary_number
    ),
    wa_confirmation_number: normalizeWhatsappNumber(
      patch.wa_confirmation_number ?? current.wa_confirmation_number
    ),
    wa_confirmation_template:
      patch.wa_confirmation_template ?? current.wa_confirmation_template,
    support_email:
      (patch.support_email ?? current.support_email ?? "admin@aturkata.my.id")
        .trim()
        .toLowerCase(),
    invoice_expiry_hours: Math.max(
      1,
      Math.min(
        168,
        Math.floor(
          Number(patch.invoice_expiry_hours ?? current.invoice_expiry_hours)
        )
      )
    ),
    catalog_page_size: catalogPageSize,
    manual_payment_accounts: Array.isArray(patch.manual_payment_accounts)
      ? patch.manual_payment_accounts
      : current.manual_payment_accounts,
    duitku_enabled:
      typeof patch.duitku_enabled === "boolean"
        ? patch.duitku_enabled
        : current.duitku_enabled,
    updated_at: new Date().toISOString(),
  };

  if (
    payload.support_email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.support_email)
  ) {
    return {
      error: "Format email dukungan tidak valid.",
      status: 400,
    };
  }

  let { data, error } = await client
    .from("store_settings")
    .upsert(payload)
    .select("*")
    .single();

  if (
    error &&
    (error.code === "PGRST204" ||
      error.message.includes("support_email") ||
      error.message.includes("catalog_page_size"))
  ) {
    const missingCols: string[] = [];
    const fallbackPayload: Record<string, unknown> = { ...payload };
    if (error.message.includes("support_email")) {
      missingCols.push("support_email");
      delete fallbackPayload.support_email;
    }
    if (error.message.includes("catalog_page_size")) {
      missingCols.push("catalog_page_size");
      delete fallbackPayload.catalog_page_size;
    }
    if (missingCols.length === 0) {
      missingCols.push("support_email", "catalog_page_size");
      delete fallbackPayload.support_email;
      delete fallbackPayload.catalog_page_size;
    }

    const retry = await client
      .from("store_settings")
      .upsert(fallbackPayload)
      .select("*")
      .single();

    if (retry.error || !retry.data) {
      // Retry dropping both optional columns in case both were missing
      const bothRemoved: Record<string, unknown> = { ...payload };
      delete bothRemoved.support_email;
      delete bothRemoved.catalog_page_size;
      const retry2 = await client
        .from("store_settings")
        .upsert(bothRemoved)
        .select("*")
        .single();
      if (retry2.error || !retry2.data) {
        return {
          error:
            retry2.error?.message ||
            "Gagal menyimpan pengaturan toko ke Supabase.",
          status: 500,
        };
      }
      data = retry2.data;
      error = null;
      return {
        settings: enrichSettings(data as Record<string, unknown>),
        error:
          "Pengaturan lain tersimpan, namun kolom support_email / catalog_page_size belum ada di tabel store_settings. Jalankan SQL ALTER TABLE dari supabase/schema.sql.",
        status: 409,
      };
    }

    return {
      settings: enrichSettings(retry.data as Record<string, unknown>),
      error: `Pengaturan lain tersimpan, namun kolom ${missingCols.join(
        ", "
      )} belum ada di tabel store_settings. Jalankan SQL ALTER TABLE dari supabase/schema.sql.`,
      status: 409,
    };
  }

  if (error || !data) {
    return {
      error: error?.message || "Gagal menyimpan pengaturan toko ke Supabase.",
      status: 500,
    };
  }

  return { settings: enrichSettings(data as Record<string, unknown>) };
}
