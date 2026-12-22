import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";
import { SettingsLive } from "@/components/settings-live";
import type { SettingsView } from "@/components/settings-form";
import { createClient } from "@/lib/supabase/server";
import type { ByoProvider } from "@/lib/pipeline/key-crypto";

/**
 * /settings — live tier limits + BYO-key management.
 *
 * The server fetches the user's app_settings row once (auth-gated) and hands
 * a SettingsView to SettingsLive; save/remove round-trip through /api/byo-key
 * which keeps the limits panel in sync after each change.
 */
export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let view: SettingsView = {
    signedIn: !!user,
    hasKey: false,
    provider: null,
    tier: "Free tier",
    limitToday: 3,
    usedToday: 0,
    remaining: 3,
  };

  if (user) {
    const { data: row } = await supabase
      .from("app_settings")
      .select("tier, daily_limit, searches_today, last_search_day, byo_provider, byo_key_encrypted")
      .eq("user_id", user.id)
      .maybeSingle();
    if (row) {
      const today = new Date().toISOString().slice(0, 10);
      const usedToday = row.last_search_day === today ? row.searches_today : 0;
      const hasKey = row.byo_key_encrypted !== null && row.byo_provider !== null;
      view = {
        signedIn: true,
        hasKey,
        provider: hasKey ? (row.byo_provider as ByoProvider) : null,
        tier: row.tier === "byo" ? "BYO tier" : "Free tier",
        limitToday: row.daily_limit,
        usedToday,
        remaining: Math.max(0, row.daily_limit - usedToday),
      };
    }
  }

  return (
    <>
      <AppHeader />
      <main className="flex-1 max-w-4xl w-full mx-auto px-gutter-lg py-section flex flex-col gap-gutter-xl">
        <header className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
            Settings
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Manage your daily AI research allowance and bring-your-own API key configuration.
          </p>
        </header>

        <SettingsLive initial={view} />
      </main>
      <AppFooter />
    </>
  );
}
