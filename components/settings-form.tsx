"use client";

import { useState } from "react";
import type { ByoProvider } from "@/lib/pipeline/key-crypto";

/**
 * Live settings views, shaped by app/api/byo-key (POST/DELETE responses)
 * and by app/settings/page.tsx for the initial server-side fetch.
 */
export interface LimitsView {
  signedIn: boolean;
  tier: string;
  usedToday: number;
  limitToday: number;
  remaining: number;
}

export interface ByoKeyView {
  hasKey: boolean;
  provider: ByoProvider | null;
}

export type SettingsView = LimitsView & ByoKeyView;

const BYO_PROVIDER_LABEL: Record<ByoProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Gemini",
};

/**
 * BYO-key panel — provider select + masked key input, save / remove
 * against /api/byo-key, plus the saved / rejected / busy states from the
 * Stitch Settings screen.
 */
export function ByoKeyForm({
  view,
  onSaved,
}: {
  view: SettingsView;
  onSaved: (view: SettingsView) => void;
}) {
  const [provider, setProvider] = useState<ByoProvider>(
    view.provider === "anthropic" ? "anthropic" : "openai"
  );
  const [key, setKey] = useState("");
  const [note, setNote] = useState<"saved" | "rejected" | null>(null);
  const [busy, setBusy] = useState(false);

  const masked = view.provider
    ? `${BYO_PROVIDER_LABEL[view.provider]} key on file`
    : "No key on file";
  const inputBorder =
    note === "rejected"
      ? "border-light-error focus:border-light-error focus:ring-light-error"
      : "border-light-outline-variant focus:border-light-primary focus:ring-light-primary";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (view.hasKey && key.trim().length === 0)) return;
    setBusy(true);
    setNote(null);
    const res = await fetch("/api/byo-key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, key: key.trim() }),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      setNote("rejected");
      return;
    }
    const saved = (await res.json()) as SettingsView;
    onSaved(saved);
    setKey("");
    setNote("saved");
  }

  async function handleRemove() {
    if (busy) return;
    setBusy(true);
    const res = await fetch("/api/byo-key", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      setNote("rejected");
      return;
    }
    const cleared = (await res.json()) as SettingsView;
    onSaved(cleared);
    setKey("");
    setNote(null);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="provider-select" className="font-label text-label-md text-light-on-surface">
            Provider
          </label>
          <select
            id="provider-select"
            value={provider}
            onChange={(e) => setProvider(e.target.value as ByoProvider)}
            disabled={busy}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm text-body-md text-light-on-surface focus:border-light-primary focus:ring-light-primary"
          >
            <option value="openai">OpenAI</option>
            <option value="anthropic">Anthropic</option>
            <option value="gemini">Gemini</option>
          </select>
        </div>

        <div className="sm:col-span-2 flex flex-col gap-gutter-xs">
          <label htmlFor="api-key-input" className="font-label text-label-md text-light-on-surface">
            API key{view.hasKey ? " (new)" : ""}
          </label>
          <input
            id="api-key-input"
            type="password"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              if (note === "rejected") setNote(null);
            }}
            placeholder={provider === "openai" ? "sk-..." : provider === "anthropic" ? "sk-ant-..." : "AIza…"}
            autoComplete="off"
            disabled={busy}
            className={`rounded border ${inputBorder} bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-md text-light-on-surface`}
          />
        </div>
      </div>

      {note === "saved" ? (
        <div
          role="status"
          className="flex items-start gap-gutter-sm p-gutter-md rounded bg-light-secondary-container border border-light-primary/30 text-light-on-secondary-container"
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            lock
          </span>
          <p className="font-body text-body-md">
            {BYO_PROVIDER_LABEL[provider]} key saved encrypted — your searches now use it (10/day).
            It never leaves this device except to your provider.
          </p>
        </div>
      ) : note === "rejected" ? (
        <div
          role="alert"
          className="flex items-start gap-gutter-sm p-gutter-md rounded bg-light-error-container text-light-on-error-container border border-light-error/30"
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            error
          </span>
          <p className="font-body text-body-md">
            This API key was rejected (401) — check it in your provider dashboard.
          </p>
        </div>
      ) : null}

      <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
        <p className="font-label text-label-md text-light-on-surface-variant flex items-center gap-gutter-xs">
          <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
            lock
          </span>
          {masked} · your key is used only for your searches
        </p>
        <div className="flex items-center gap-gutter-sm">
          {view.hasKey && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              Remove key
            </button>
          )}
          <button
            type="submit"
            disabled={busy || (view.hasKey && key.trim().length === 0)}
            className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change disabled:opacity-50 disabled:hover:bg-light-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            {busy ? "Saving…" : view.hasKey ? "Update encrypted key" : "Save encrypted key"}
          </button>
        </div>
      </footer>
    </form>
  );
}

/** "Your limits" panel — tier, used/limit today, and the usage bar. */
export function LimitsPanel({ view }: { view: LimitsView }) {
  const pct = view.limitToday > 0 ? Math.round((view.usedToday / view.limitToday) * 100) : 0;
  return (
    <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-title text-title-lg text-light-on-surface">Your limits</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            {view.signedIn
              ? `${view.tier} · ${view.usedToday}/${view.limitToday} searches used today`
              : "Sign in to see your daily AI research allowance"}
          </p>
        </div>
        {view.signedIn && (
          <span className="font-mono text-mono-md text-light-primary tabular-nums">
            {view.remaining} remaining
          </span>
        )}
      </div>

      <div
        className="w-full h-3 rounded-full bg-light-surface-container-high overflow-hidden"
        role="progressbar"
        aria-valuenow={view.usedToday}
        aria-valuemin={0}
        aria-valuemax={view.limitToday}
        aria-label="Daily search usage"
      >
        <div
          className="h-full rounded-full bg-light-primary"
          style={{ width: view.signedIn ? `${pct}%` : "0%" }}
        />
      </div>
    </article>
  );
}
