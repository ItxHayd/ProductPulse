"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ProductCard } from "./product-card";
import { SearchProgressCard } from "./search-progress";
import { createClient } from "@/lib/supabase/client";
import { searchQuotaCaption } from "@/lib/sample-data";
import type { Product } from "@/lib/types";
import type { PollState } from "@/lib/pipeline/steps";

type Phase =
  | { kind: "checking" }
  | { kind: "idle" }
  | { kind: "auth" }
  | { kind: "progress"; step: number; detail: string | null; note?: string }
  | { kind: "done"; products: Product[]; note?: string }
  | { kind: "failed"; message: string };

const POLL_MS = 2000;
const STALL_MS = 3 * 60_000;

/** Sample queries offered on the idle screen (no auto-start). */
const SAMPLE_QUERIES = ["portable phone cooler", "pet hair remover", "RGB LED strip lights"];

function queryHref(q: string): string {
  return `/search?q=${encodeURIComponent(q)}`;
}

function nextHref(query: string, runId?: string): string {
  const target = runId
    ? `/search?run=${encodeURIComponent(runId)}&q=${encodeURIComponent(query)}`
    : `/search?q=${encodeURIComponent(query)}`;
  return `/sign-in?next=${encodeURIComponent(target)}`;
}

export function SearchJob({ query, runId }: { query: string; runId?: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: "checking" });
  /** Query text back-filled from the poll payload (re-display mode without `q`). */
  const [liveQuery, setLiveQuery] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);

  // What to show in the active-query context: the URL `q`, the poll payload's
  // query, or a placeholder while re-displaying a run without `q`.
  const displayQuery =
    query || liveQuery || (runId ? "Loading saved results…" : "");

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    const stopPolling = () => {
      if (timer.current) {
        clearInterval(timer.current);
        timer.current = null;
      }
    };

    async function startPolling(runId: string) {
      stopPolling();
      timer.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/search/${encodeURIComponent(runId)}`, {
            cache: "no-store",
          });
          if (res.status === 401) {
            setPhase({ kind: "auth" });
            stopPolling();
            return;
          }
          if (res.status === 404) {
            setPhase({
              kind: "failed",
              message: "This search no longer exists — it may have been replaced by a newer one.",
            });
            stopPolling();
            return;
          }
          if (!res.ok) return; // transient server hiccup — keep polling
          const data: PollState = (await res.json()) as PollState;
          if (data.query) setLiveQuery(data.query);
          if (data.status === "in-progress") {
            const note =
              Date.now() - startedAt.current > STALL_MS
                ? "Still working — results are saved to My Searches the moment it finishes."
                : undefined;
            setPhase({ kind: "progress", step: data.currentStep, detail: data.stepDetail, note });
          } else if (data.status === "completed") {
            setPhase({ kind: "done", products: data.products });
            stopPolling();
          } else {
            setPhase({ kind: "failed", message: "This search hit a problem. Try again in a moment." });
            stopPolling();
          }
        } catch {
          /* network blip — keep polling */
        }
      }, POLL_MS);
    }

    async function boot() {
      // Re-displaying a saved run (My Searches link) — poll it directly.
      // No new job, no quota.
      if (runId) {
        const { data } = await supabase.auth.getSession();
        if (cancelled) return;
        if (!data.session) {
          setPhase({ kind: "auth" });
          return;
        }
        startedAt.current = Date.now();
        setPhase({ kind: "progress", step: 0, detail: "Loading saved results…" });
        await startPolling(runId);
        return;
      }

      // No real query → idle screen (input + sample chips), no job started.
      if (!query.trim()) {
        setPhase({ kind: "idle" });
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        setPhase({ kind: "auth" });
        return;
      }

      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        });
        if (cancelled) return;

        if (res.status === 401) {
          setPhase({ kind: "auth" });
          return;
        }
        if (res.status === 429 || res.status === 400 || res.status >= 500) {
          const body = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
          setPhase({
            kind: "failed",
            message:
              res.status === 429
                ? (body.message ?? "You've reached today's AI search limit.")
                : body.message ?? body.error ?? "Couldn't start the search. Try again.",
          });
          return;
        }
        const body = (await res.json()) as { runId?: string };
        if (!body.runId) {
          setPhase({ kind: "failed", message: "No research job was started." });
          return;
        }
        startedAt.current = Date.now();
        setPhase({ kind: "progress", step: 0, detail: "Starting research…" });
        await startPolling(body.runId);
      } catch {
        if (!cancelled) setPhase({ kind: "failed", message: "Couldn't reach the search service." });
      }
    }

    boot();
    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [query, runId]);

  // Shared header: the active query + a status chip that reflects the phase.
  const chip =
    phase.kind === "progress" ? (
      <span className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-surface-container-high text-light-on-surface-variant font-label text-label-lg">
        <span className="material-symbols-outlined text-title-md animate-spin" aria-hidden="true">
          progress_activity
        </span>
        Researching…
      </span>
    ) : phase.kind === "done" ? (
      <span className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg">
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          check_circle
        </span>
        Done
      </span>
    ) : (
      <span className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded bg-light-surface-container-high text-light-on-surface-variant font-label text-label-lg">
        {phase.kind === "checking" ? "Starting…" : "Ready"}
      </span>
    );

  return (
    <div className="flex flex-col gap-section">
      {/* Active search query context, or the idle start screen */}
      {displayQuery ? (
        <section
          aria-label="Active search query"
          className="flex flex-col items-center text-center gap-gutter-md max-w-3xl mx-auto w-full"
        >
          <div className="w-full flex flex-col sm:flex-row sm:items-center gap-gutter-sm p-gutter-xs rounded-md bg-light-surface-container-lowest border border-light-primary shadow-sm">
            <div className="flex-1 flex items-center gap-gutter-sm px-gutter-sm">
              <span className="material-symbols-outlined text-title-lg text-light-primary" aria-hidden="true">
                search
              </span>
              <span className="w-full text-body-md text-light-on-surface">{displayQuery}</span>
            </div>
            {chip}
          </div>
          <p className="font-label text-label-md text-light-on-surface-variant">
            {runId
              ? "Re-opening saved results — this doesn’t use one of your searches."
              : searchQuotaCaption}
          </p>
        </section>
      ) : (
        <section
          aria-label="Start a product research"
          className="flex flex-col items-center text-center gap-gutter-md max-w-3xl mx-auto w-full"
        >
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              What should we research?
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">{searchQuotaCaption}</p>
          </div>
          <form
            action="/search"
            method="get"
            className="w-full flex flex-col sm:flex-row sm:items-center gap-gutter-sm p-gutter-xs rounded-md bg-light-surface-container-lowest border border-light-primary shadow-sm"
          >
            <div className="flex-1 flex items-center gap-gutter-sm px-gutter-sm">
              <span className="material-symbols-outlined text-title-lg text-light-primary" aria-hidden="true">
                search
              </span>
              <input
                type="search"
                name="q"
                required
                minLength={3}
                placeholder="e.g. portable blender, cat water fountain, ring light"
                className="w-full bg-transparent text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/60 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="shrink-0 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              Start research
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </form>
          <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
            {SAMPLE_QUERIES.map((s) => (
              <Link
                key={s}
                href={queryHref(s)}
                className="rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-md text-light-on-surface-variant hover:text-light-primary hover:border-light-primary transition-colors duration-state-change"
              >
                {s}
              </Link>
            ))}
          </div>
        </section>
      )}

      {(query || runId) && phase.kind === "checking" && (
        <p className="text-center font-body text-body-md text-light-on-surface-variant">
          {runId ? "Loading saved results…" : "Checking your session…"}
        </p>
      )}

      {phase.kind === "auth" && (
        <section
          aria-label={runId ? "Sign in to open saved search" : "Sign in to run AI research"}
          className="max-w-md mx-auto w-full"
        >
          <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-lg items-center text-center">
            <span className="w-12 h-12 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                lock
              </span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {runId ? "Sign in to open this search" : "Sign in to run AI research"}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                {searchQuotaCaption}. Your results are saved to My Searches.
              </p>
            </div>
            <Link
              href={nextHref(query, runId)}
              className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              Sign in or create a free account
            </Link>
          </article>
        </section>
      )}

      {phase.kind === "progress" && (
        <>
          <SearchProgressCard
            query={query}
            activeIndex={Math.min(phase.step, 4)}
            activeDetail={phase.detail}
          />
          {phase.note && (
            <p className="text-center font-body text-body-md text-light-on-surface-variant max-w-3xl mx-auto">
              {phase.note}
            </p>
          )}
        </>
      )}

      {phase.kind === "done" &&
        (phase.products.length > 0 ? (
          <section aria-labelledby="results-heading" className="flex flex-col gap-gutter-lg max-w-5xl mx-auto w-full">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2
                  id="results-heading"
                  className="font-headline text-headline-md text-light-on-surface"
                >
                  Results for &ldquo;{displayQuery}&rdquo;
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {phase.products.length} scored opportunities · saved to My Searches
                </p>
              </div>
              <Link
                href="/my-searches"
                className="font-label text-label-md text-light-primary hover:underline self-start sm:self-end"
              >
                View My Searches
              </Link>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
              {phase.products.map((product, i) => (
                <ProductCard key={product.id} product={product} defaultOpen={i === 0} />
              ))}
            </div>
          </section>
        ) : (
          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            No usable products came back for this query. Try more specific keywords.
          </p>
        ))}

      {phase.kind === "failed" && (
        <section aria-label="Search failed" className="max-w-md mx-auto w-full">
          <article className="rounded-md bg-light-error-container/40 border border-light-error/30 p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <span className="material-symbols-outlined text-title-lg text-light-error" aria-hidden="true">
                error
              </span>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Search didn&rsquo;t finish
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">{phase.message}</p>
            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <Link
                href="/my-searches"
                className="flex-1 inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors duration-state-change"
              >
                View My Searches
              </Link>
              <Link
                href="/"
                className="flex-1 inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-jade-forest transition-colors duration-state-change"
              >
                Try a different search
              </Link>
            </div>
          </article>
        </section>
      )}
    </div>
  );
}
