/**
 * Safe Supabase browser client (anon key only).
 * Does not break build when env is missing.
 * NEVER use SUPABASE_SERVICE_ROLE_KEY here.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnvConfig, getSupabaseConnectionInfo } from "./supabaseConfig";
import type { SupabaseConnectionInfo } from "./supabaseTypes";

let cached: SupabaseClient | null = null;

export function getSupabaseFoundationClient(): SupabaseClient | null {
  const cfg = getSupabaseEnvConfig();
  if (!cfg.isConfigured) {
    if (cfg.enableSupabase && typeof console !== "undefined") {
      console.warn("[CE Supabase] Foundation client not initialized:", getSupabaseConnectionInfo().message);
    }
    return null;
  }
  if (!cached) {
    cached = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Keep the pre-portal-move storage key (sb-api-auth-token) so
        // existing remembered sessions survive the URL change to the
        // portal domain instead of forcing a re-login everywhere.
        storageKey: "sb-api-auth-token",
      },
    });
  }
  return cached;
}

export function resetSupabaseFoundationClient(): void {
  cached = null;
}

export function getSupabaseInfo(): SupabaseConnectionInfo {
  return getSupabaseConnectionInfo();
}

/** Re-export for callers that need legacy path too */
export { getSupabaseEnvConfig };
