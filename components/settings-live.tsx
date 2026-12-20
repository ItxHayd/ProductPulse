"use client";

import { useState } from "react";
import { ByoKeyForm, LimitsPanel, type SettingsView } from "./settings-form";

/**
 * Client state holder for the settings screen: receives the server-fetched
 * SettingsView and keeps the limits panel + BYO form in sync as keys are
 * saved or removed through /api/byo-key.
 */
export function SettingsLive({ initial }: { initial: SettingsView }) {
  const [view, setView] = useState<SettingsView>(initial);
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
    </>
  );
}
