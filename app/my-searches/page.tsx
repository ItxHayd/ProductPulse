import Link from "next/link";
import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";
import { getMySearches } from "@/lib/data/my-searches";
import type { SearchRun } from "@/lib/types";

/** Score badge tone, same thresholds as the card badges. */
function scoreTone(score?: number) {
  if (score === undefined)
    return "text-light-on-surface-variant";
  if (score >= 70)
    return "bg-light-primary/10 border border-light-primary/30 text-light-primary";
  if (score >= 60)
    return "bg-light-surface-container-high text-light-on-surface";
  return "bg-light-secondary-container text-light-on-secondary-container";
}

function SearchRunRow({ run }: { run: SearchRun }) {
  const inProgress = run.status === "in-progress";

  return (
    <tr className="hover:bg-light-surface-container-low transition-colors duration-state-change">
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg max-w-[14rem]">
        <Link
          href={run.href}
          title={run.query}
          className={
            inProgress
              ? "block truncate font-title text-title-md text-light-primary hover:underline"
              : "block truncate font-title text-title-md text-light-on-surface hover:text-light-primary"
          }
        >
          &ldquo;{run.query}&rdquo;
        </Link>
      </td>
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
        <span className="font-body text-body-md text-light-on-surface-variant tabular-nums">
          {run.date}
        </span>
      </td>
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg text-right whitespace-nowrap">
        <span
          className={`font-mono text-mono-md tabular-nums ${
            run.resultsCount !== undefined ? "text-light-on-surface" : "text-light-on-surface-variant"
          }`}
        >
          {run.resultsCount ?? "—"}
        </span>
      </td>
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg max-w-[18rem]">
        {run.topProduct ? (
          <div className="flex items-center gap-gutter-sm min-w-0">
            {run.topProductImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={run.topProductImage}
                alt=""
                className="w-10 h-10 rounded object-cover shrink-0"
              />
            )}
            <span
              title={run.topProduct}
              className="font-body text-body-md text-light-on-surface min-w-0 line-clamp-2"
            >
              {run.topProduct}
            </span>
          </div>
        ) : (
          <span className="font-body text-body-md text-light-on-surface-variant">
            Analyzing suppliers...
          </span>
        )}
      </td>
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
        <span
          className={`inline-flex items-center rounded-full px-gutter-sm py-gutter-xs font-label text-label-md tabular-nums ${scoreTone(
            run.topScore
          )}`}
        >
          {run.topScore !== undefined ? `Opp ${run.topScore}/100` : "—"}
        </span>
      </td>
      <td className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
        <span
          className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${
            inProgress
              ? "bg-light-secondary-container text-light-on-secondary-container"
              : "bg-light-surface-container-low border border-light-outline-variant text-light-on-surface"
          }`}
        >
          {inProgress ? (
            <span
              className="w-2 h-2 rounded-full bg-light-primary animate-pulse"
              aria-hidden="true"
            />
          ) : (
            <span
              className="material-symbols-outlined text-label-lg text-light-primary"
              aria-hidden="true"
            >
              check_circle
            </span>
          )}
          {inProgress ? "In progress" : "Completed"}
        </span>
      </td>
    </tr>
  );
}

export default async function MySearchesPage() {
  const runs = await getMySearches();
  return (
    <>
      <AppHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-section flex flex-col gap-gutter-lg">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              My Searches
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Your 3 most recent AI research runs, saved automatically with
              supplier estimates and playbooks. Click a query to re-open its
              results.
            </p>
          </div>
          <Link
            href="/search"
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            New AI search
          </Link>
        </header>

        {/* Search history */}
        {runs.length === 0 ? (
          <section
            aria-label="No saved searches yet"
            className="flex flex-col items-center justify-center gap-gutter-md rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-section text-center"
          >
            <span
              className="material-symbols-outlined text-display-lg-mobile md:text-display-lg text-light-outline"
              aria-hidden="true"
            >
              history
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-title text-title-md text-light-on-surface">No searches yet</p>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Run your first AI product research search and your 3 most
                recent runs will be saved here automatically.
              </p>
            </div>
            <Link
              href="/search"
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-jade-forest transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                search
              </span>
              New AI search
            </Link>
          </section>
        ) : (
          <section aria-label="Saved search runs">
            <div className="w-full overflow-x-auto rounded-md border border-light-outline-variant bg-light-surface-container-lowest shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Query
                      </span>
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Date
                      </span>
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg text-right whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Results
                      </span>
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Top product
                      </span>
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Top score
                      </span>
                    </th>
                    <th scope="col" className="px-gutter-sm py-gutter-md md:px-gutter-lg whitespace-nowrap">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Status
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {runs.map((run) => (
                    <SearchRunRow key={run.id} run={run} />
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <AppFooter />
    </>
  );
}
