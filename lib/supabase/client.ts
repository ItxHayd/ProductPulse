import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database";

/**
 * Browser client — use in "use client" components (auth forms, live
 * quota checks). Reads the auth cookie set by lib/supabase/server.ts.
 */
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
