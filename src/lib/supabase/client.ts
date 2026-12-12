import { createClient } from "@supabase/supabase-js";

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  return {
    url,
    publishableKey,
    configured: Boolean(url && publishableKey),
  };
}

export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabasePublicConfig();
  if (!url || !publishableKey) return null;

  return createClient(url, publishableKey);
}
