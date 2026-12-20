import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const MISSING_SECRET_ERROR =
  "SUPABASE_SECRET_KEY belum terpasang di environment server (.env.local / Vercel). Tambahkan kunci sb_secret_... agar perubahan tersimpan ke database Supabase.";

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

/**
 * Privileged server-side Supabase client (uses SUPABASE_SECRET_KEY / service_role).
 * Returns null when secret key is missing so callers NEVER silently fake DB writes.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  if (!cfg.url || !cfg.secretKey) return null;

  return createClient(cfg.url, cfg.secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Public server-side Supabase client (uses publishable/anon key) for Auth operations
 * and RLS-protected public reads (active items, store settings).
 */
export function createSupabasePublicServerClient(): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  const key = cfg.publishableKey || cfg.secretKey;
  if (!cfg.url || !key) return null;

  return createClient(cfg.url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * User-scoped server-side Supabase client carrying the verified user's Bearer JWT
 * so RLS policies (like auth.uid() = id) apply cleanly.
 */
export function createSupabaseUserServerClient(
  accessToken: string
): SupabaseClient | null {
  const cfg = getSupabaseServerConfig();
  const key = cfg.publishableKey || cfg.secretKey;
  if (!cfg.url || !key || !accessToken) return null;

  return createClient(cfg.url, key, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
