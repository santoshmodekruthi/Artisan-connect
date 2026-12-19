import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Next.js exposes browser-safe env vars with the NEXT_PUBLIC_ prefix.
// Never place a Supabase service_role / secret key in this file.
function normalizeSupabaseUrl(raw: string | undefined): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  try {
    // Strip any accidental trailing path such as /rest/v1/ or /auth/v1
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, "");
  }
}

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
  "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : "Supabase is not configured yet. Please add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to roots-hands/.env.local and restart the dev server.";

let client: SupabaseClient | null = null;

/** Returns the single reusable Supabase client instance (or throws a helpful message if env vars are missing). */
export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(supabaseConfigError || "Supabase environment variables are missing.");
  }
  if (!client) {
    client = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

/** Optional nullable accessor for places that want to render a setup banner instead of throwing. */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? getSupabaseClient()
  : null;
