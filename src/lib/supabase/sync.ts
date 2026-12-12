import { createSupabaseAdminClient, getSupabaseServerConfig } from "@/lib/supabase/server";
import type { CatalogItem, StoreSettings } from "@/types/catalog";

export async function fetchSupabaseCatalog(
  includeInactive = false
): Promise<{ items: CatalogItem[] | null; settings: StoreSettings | null }> {
  const client = createSupabaseAdminClient();
  if (!client) return { items: null, settings: null };

  try {
    let query = client
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });

    if (!includeInactive) {
      query = query.eq("is_active", true);
    }

    const [{ data: itemsData, error: itemsErr }, { data: settingsData, error: settingsErr }] =
      await Promise.all([
        query,
        client.from("store_settings").select("*").eq("id", 1).maybeSingle(),
      ]);

    const items =
      !itemsErr && Array.isArray(itemsData) && itemsData.length > 0
        ? (itemsData as CatalogItem[])
        : null;

    const settings =
      !settingsErr && settingsData
        ? (settingsData as StoreSettings)
        : null;

    return { items, settings };
  } catch {
    return { items: null, settings: null };
  }
}

export async function upsertSupabaseItem(
  item: CatalogItem
): Promise<boolean> {
  const cfg = getSupabaseServerConfig();
  if (!cfg.hasSecret) return false;
  const client = createSupabaseAdminClient();
  if (!client) return false;

  try {
    const { error } = await client.from("items").upsert(item);
    return !error;
  } catch {
    return false;
  }
}

export async function updateSupabaseSettings(
  settings: StoreSettings
): Promise<boolean> {
  const cfg = getSupabaseServerConfig();
  if (!cfg.hasSecret) return false;
  const client = createSupabaseAdminClient();
  if (!client) return false;

  try {
    const {
      duitku_credentials_configured: _ignoredCfg,
      duitku_env: _ignoredEnv,
      ...dbSettings
    } = settings;
    void _ignoredCfg;
    void _ignoredEnv;

    const { error } = await client
      .from("store_settings")
      .upsert({ id: 1, ...dbSettings });
    return !error;
  } catch {
    return false;
  }
}
