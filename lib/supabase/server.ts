import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database";

/**
 * Server client for RSCs, route handlers and server actions.
 * The auth cookie set at sign-in is read here; any session refresh
 * is flushed back through setAll, so call this before every
 * supabase.auth.* or supabase.from() in server code.
 */
export async function createClient() {
  const cookieStore = await cookies();

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Called from a Server Component — safe to ignore;
            // middleware/route handlers do the flushing.
          }
        },
      },
    }
  );

  return supabase;
}
