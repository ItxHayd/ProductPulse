"use client";

import { inProgressSteps } from "@/lib/sample-data";

type StepState = "done" | "active" | "pending";

function stepStates(activeIndex: number): StepState[] {
  return inProgressSteps.map((_, i) =>
    i < activeIndex ? "done" : i === activeIndex ? "active" : "pending"
  );
}

/**
 * 5-step research stepper. `activeIndex` (0–4) marks the running step;
 * `activeDetail` overrides the static detail line for that step — the search
 * page feeds it the live `step_detail` from the polled job status.
 */
export function SearchProgressCard({
  query,
  activeIndex = 2,
  activeDetail,
}: {
  query: string;
  activeIndex?: number;
  activeDetail?: string | null;
}) {
  const states = stepStates(activeIndex);

  return (
    <section aria-labelledby="progress-heading" className="max-w-4xl mx-auto w-full">
      <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-xl">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1
              id="progress-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Researching “{query}”
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              You can leave — results are saved to My Searches.
            </p>
          </div>
          <a
            href="/my-searches"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            Go to My Searches
          </a>
        </header>

        <ol className="flex flex-col gap-gutter-md" aria-label="AI research progress">
          {inProgressSteps.map((step, i) => {
            const state = states[i];
            return (
              <li
                key={step.title}
                aria-current={state === "active" ? "step" : undefined}
                className={
                  state === "active"
                    ? "flex items-center justify-between gap-gutter-md p-gutter-md rounded bg-light-secondary-container/40 border border-light-primary"
                    : "flex items-center justify-between gap-gutter-md p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant"
                }
              >
                <div className="flex items-center gap-gutter-md">
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-label text-label-md ${
                      state === "pending"
                        ? "bg-light-surface-container-high text-light-on-surface-variant"
                        : "bg-light-primary text-light-on-primary"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={`font-title text-title-md ${
                        state === "pending"
                          ? "text-light-on-surface-variant"
                          : "text-light-on-surface"
                      }`}
                    >
                      {step.title}
                    </span>
                    {state === "active" && (activeDetail ?? step.detail) && (
                      <span className="font-body text-body-md text-light-on-surface-variant">
                        {activeDetail ?? step.detail}
                      </span>
                    )}
                  </div>
                </div>

                {state === "done" && (
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      check_circle
                    </span>
                    Done
                  </span>
                )}
                {state === "active" && (
                  <span className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary">
                    <span
                      className="w-2.5 h-2.5 rounded-full bg-light-primary animate-pulse"
                      aria-hidden="true"
                    ></span>
                    In progress
                  </span>
                )}
                {state === "pending" && (
                  <span className="font-label text-label-md text-light-on-surface-variant">
                    Queued
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </article>
    </section>
  );
}
