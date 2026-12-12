import { createClient } from "@supabase/supabase-js";

export function getSupabaseServerConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  return {
    url,
    secretKey,
    publishableKey,
    hasPublic: Boolean(url && publishableKey),
    hasSecret: Boolean(url && secretKey),
  };
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseServerConfig();
  return cfg.hasPublic || cfg.hasSecret;
}

export function createSupabaseAdminClient() {
  const cfg = getSupabaseServerConfig();
  const key = cfg.secretKey || cfg.publishableKey;
  if (!cfg.url || !key) return null;

  return createClient(cfg.url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
