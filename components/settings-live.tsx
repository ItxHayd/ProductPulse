"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ByoKeyForm, LimitsPanel, type SettingsView } from "./settings-form";

/**
 * Client state holder for the settings screen: receives the server-fetched
 * SettingsView and keeps the limits panel + BYO form in sync as keys are
 * saved or removed through /api/byo-key.
 */
export function SettingsLive({ initial }: { initial: SettingsView }) {
  const [view, setView] = useState<SettingsView>(initial);
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <LimitsPanel view={view} />

      {/* Bring-your-own-key panel */}
      <section aria-labelledby="byo-heading">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 id="byo-heading" className="font-title text-title-lg text-light-on-surface">
                Your provider key
              </h2>
              <span className="rounded-full bg-light-secondary-container text-light-on-secondary-container px-gutter-sm py-gutter-xs font-label text-label-sm">
                Up to 10 searches/day
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Connect your own provider key to unlock higher daily research limits.
            </p>
          </header>
          <ByoKeyForm view={view} onSaved={setView} />
        </article>
      </section>

      {/* Account section */}
      <section aria-labelledby="account-heading">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-lg">
          <header className="flex flex-col gap-gutter-xs">
            <h2 id="account-heading" className="font-title text-title-lg text-light-on-surface">
              Account
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {view.signedIn
                ? "Sign out of ProductPulse on this device. Your saved searches and provider key stay on your account."
                : "You are browsing without an account — sign in for 3 free AI research searches per day."}
            </p>
          </header>
          {view.signedIn ? (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm self-start rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          ) : (
            <Link
              href="/sign-in"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm self-start rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                login
              </span>
              Sign in
            </Link>
          )}
        </article>
      </section>
    </>
  );
}
