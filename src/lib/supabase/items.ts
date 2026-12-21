import type { CatalogItem, StoreSettings } from "@/types/catalog";
import {
  createSupabaseAdminClient,
  createSupabasePublicServerClient,
  MISSING_SECRET_ERROR,
} from "@/lib/supabase/server";
import { slugify } from "@/lib/format";
import {
  enrichSettings,
  isUuid,
  isValidImageUrl,
  normalizeItemRow,
} from "@/lib/supabase/shared";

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

  const [{ data: itemsData, error: itemsErr }, { data: settingsData }] =
    await Promise.all([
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

export async function fetchSupabaseItemBySlug(
  slug: string
): Promise<{ item: CatalogItem | null; settings: StoreSettings }> {
  const client =
    createSupabaseAdminClient() || createSupabasePublicServerClient();
  if (!client) {
    return { item: null, settings: enrichSettings(null) };
  }

  const [{ data: itemData }, { data: settingsData }] = await Promise.all([
    client
      .from("items")
      .select("*")
      .eq("slug", slug.trim())
      .eq("is_active", true)
      .maybeSingle(),
    client.from("store_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  return {
    item: itemData
      ? normalizeItemRow(itemData as Record<string, unknown>)
      : null,
    settings: enrichSettings(
      (settingsData as Record<string, unknown> | null) ?? null
    ),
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
  const salePrice = Math.max(
    0,
    Math.round(Number(input.sale_price ?? basePrice))
  );
  if (!Number.isFinite(basePrice) || !Number.isFinite(salePrice)) {
    return { error: "Harga tidak valid.", status: 400 };
  }

  const itemType = input.item_type === "service" ? "service" : "goods";
  const trackStock = itemType === "service" ? false : Boolean(input.track_stock);
  const stock = trackStock
    ? Math.max(0, Math.floor(Number(input.stock ?? 0)))
    : null;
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
