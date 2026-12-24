import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database";

/**
 * Service-role client — server-only writes to tables that anon/auth
 * clients cannot reach (e.g. daily_picks, written by the 00:00 UTC
 * cron). Bypasses RLS, but in this project service_role still needs the
 * explicit table grant from supabase/migrations/0006 (without it the
 * upsert fails with "permission denied for table daily_picks"). Must
 * never be imported from client components.
 *
 * The key comes from SUPABASE_SERVICE_ROLE_KEY (Supabase project
 * Settings → API, `service_role` secret). It is server env only and
 * must never ship to the browser.
 */
type Client = SupabaseClient<Database>;
let cached: Client | null = null;

export function createServiceClient(): Client {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not set. Add the service_role key to your server environment (see .env.example)."
    );
  }
  if (!cached) cached = createClient<Database>(url, key);
  return cached;
}
