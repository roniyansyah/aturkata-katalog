import type { StoreSettings } from "@/types/catalog";
import {
  createSupabaseAdminClient,
  createSupabasePublicServerClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { normalizeWhatsappNumber } from "@/lib/format";
import { enrichSettings } from "@/lib/supabase/shared";
import {
  DEFAULT_THEME_COLORS,
  isValidHexColor,
  normalizeThemeColors,
} from "@/lib/theme";

const OPTIONAL_SETTINGS_COLS = [
  "support_email",
  "catalog_page_size",
  "theme_colors",
] as const;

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

  if (patch.theme_colors && typeof patch.theme_colors === "object") {
    const entries = Object.entries(
      patch.theme_colors as unknown as Record<string, unknown>
    );
    for (const [k, v] of entries) {
      if (k in DEFAULT_THEME_COLORS && !isValidHexColor(v)) {
        return {
          error: `Format warna tema "${k}" tidak valid. Gunakan format hex #RRGGBB.`,
          status: 400,
        };
      }
    }
  }

  const themeColors = patch.theme_colors
    ? normalizeThemeColors({
        ...(current.theme_colors || DEFAULT_THEME_COLORS),
        ...patch.theme_colors,
      })
    : normalizeThemeColors(current.theme_colors || DEFAULT_THEME_COLORS);

  const payload: Record<string, unknown> = {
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
    theme_colors: themeColors,
    updated_at: new Date().toISOString(),
  };

  if (
    payload.support_email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.support_email))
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

  if (error) {
    const missingCols = OPTIONAL_SETTINGS_COLS.filter((col) =>
      error?.message.includes(col)
    );
    const shouldRetry =
      missingCols.length > 0 || error.code === "PGRST204";

    if (shouldRetry) {
      const colsToDrop =
        missingCols.length > 0 ? [...missingCols] : [...OPTIONAL_SETTINGS_COLS];
      const fallbackPayload: Record<string, unknown> = { ...payload };
      for (const col of colsToDrop) {
        delete fallbackPayload[col];
      }

      const retry = await client
        .from("store_settings")
        .upsert(fallbackPayload)
        .select("*")
        .single();

      if (retry.error || !retry.data) {
        // Fallback: drop all optional columns if another one was also missing
        const minimalPayload: Record<string, unknown> = { ...payload };
        for (const col of OPTIONAL_SETTINGS_COLS) {
          delete minimalPayload[col];
        }
        const retry2 = await client
          .from("store_settings")
          .upsert(minimalPayload)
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
        return {
          settings: enrichSettings(retry2.data as Record<string, unknown>),
          error:
            "Pengaturan lain tersimpan, namun beberapa kolom terbaru (support_email / catalog_page_size / theme_colors) belum ada di tabel store_settings. Jalankan ulang supabase/schema.sql.",
          status: 409,
        };
      }

      data = retry.data;
      error = null;
      return {
        settings: enrichSettings(data as Record<string, unknown>),
        error: `Pengaturan lain tersimpan, namun kolom ${colsToDrop.join(
          ", "
        )} belum ada di tabel store_settings. Jalankan ulang supabase/schema.sql.`,
        status: 409,
      };
    }
  }

  if (error || !data) {
    return {
      error: error?.message || "Gagal menyimpan pengaturan toko ke Supabase.",
      status: 500,
    };
  }

  return { settings: enrichSettings(data as Record<string, unknown>) };
}
