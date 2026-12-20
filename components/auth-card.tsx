"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { signInPreviewProduct } from "@/lib/sample-data";

type AuthMode = "signin" | "signup";

/** Resolve a `?next=` redirect target; block absolute / protocol-relative URLs. */
function safeNext(raw: string | null | undefined): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/";
}

function nextFromUrl(): string {
  if (typeof window === "undefined") return "/";
  return safeNext(new URLSearchParams(window.location.search).get("next"));
}

/**
 * Sign in / Create free account card with the Stitch tab toggle.
 * Supabase email/password: sign-in completes and follows `?next=`; sign-up
 * may require email confirmation (no session yet) — in that case it flips to
 * the sign-in tab with a notice.
 */
export function AuthCard() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();
    const destination = nextFromUrl();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://productsearch.vercel.app";

    if (mode === "signin") {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (err) {
        setError(err.message || "Sign-in failed.");
        return;
      }
      router.replace(destination);
      return;
    }

    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${siteUrl}/sign-in`,
      },
    });
    setBusy(false);
    if (err) {
      setError(err.message || "Could not create the account.");
      return;
    }
    if (!data.session) {
      setMode("signin");
      setNotice("Account created — check your inbox to confirm your email, then sign in.");
      return;
    }
    router.replace(destination);
  }

  const activeTabClass =
    "py-gutter-xs px-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg shadow-sm transition-colors duration-state-change";
  const inactiveTabClass =
    "py-gutter-xs px-gutter-sm rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change";

  return (
    <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
      <div
        className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => setMode("signin")}
          className={mode === "signin" ? activeTabClass : inactiveTabClass}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => setMode("signup")}
          className={mode === "signup" ? activeTabClass : inactiveTabClass}
        >
          Create free account
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded border border-light-error/30 bg-light-error-container/40 px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface-variant"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded border border-light-outline-variant bg-light-secondary-container/40 px-gutter-sm py-gutter-xs font-body text-body-md text-light-on-surface-variant"
        >
          {notice}
        </p>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="auth-email" className="font-label text-label-md text-light-on-surface">
            Work email
          </label>
          <input
            id="auth-email"
            type="email"
            placeholder="you@storefront.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="auth-password" className="font-label text-label-md text-light-on-surface">
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            placeholder="••••••••"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-light-primary"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary mt-gutter-xs disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {busy && (
            <span className="material-symbols-outlined text-title-md animate-spin" aria-hidden="true">
              progress_activity
            </span>
          )}
          {mode === "signin" ? "Sign in" : "Create free account"}
        </button>
      </form>

      <p className="text-center font-label text-label-md text-light-on-surface-variant pt-gutter-sm border-t border-light-outline-variant">
        Free: 3 AI searches/day
      </p>
    </article>
  );
}

/** Left rail of the sign-in screen: pitch + Daily Picks preview. */
export function AuthPreview({ product }: { product?: typeof signInPreviewProduct }) {
  const item = product ?? signInPreviewProduct;
  return (
    <section aria-label="ProductPulse overview" className="flex flex-col gap-gutter-lg p-gutter-lg">
      <Link
        href="/"
        className="inline-flex items-center gap-gutter-sm w-fit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/productpulse-mark.svg"
          alt=""
          width={36}
          height={36}
          className="w-9 h-9 rounded"
        />
        <span className="font-headline text-headline-md text-light-on-surface">ProductPulse</span>
      </Link>

      <div className="flex flex-col gap-gutter-sm">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
          AI finds the products that print money.
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
          Real supplier pricing, real demand data, one score you can trust.
        </p>
      </div>

      <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md shadow-sm flex items-center gap-gutter-md">
        <div className="w-20 h-20 rounded bg-light-surface-container-low overflow-hidden shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col gap-gutter-xs flex-1">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-title text-title-md text-light-on-surface">{item.name}</span>
            <span className="rounded-full bg-light-primary/10 border border-light-primary/30 text-light-primary px-gutter-sm py-gutter-xs font-label text-label-sm tabular-nums">
              Opp {item.opportunityScore}/100
            </span>
          </div>
          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            ${item.estimates.suggestedPrice.toFixed(2)} · Net profit $
            {item.estimates.netProfitPerUnit.toFixed(2)}/unit · Margin{" "}
            {item.estimates.marginPct}%
          </p>
          <span className="font-label text-label-sm text-light-primary">
            Today’s #1 Daily Pick · ↗ Demand +{item.trend.changePct}% / 90d
          </span>
        </div>
      </article>
    </section>
  );
}
