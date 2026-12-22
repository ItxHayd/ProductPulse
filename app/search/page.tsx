import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";
import { SearchJob } from "@/components/search-job";

interface SearchPageProps {
  searchParams: Promise<{ q?: string; run?: string }>;
}

/**
 * /search?q=… — the live AI research screen.
 *
 * With a real `q`: `SearchJob` (client) checks the session, POSTs
 * /api/search to start (or resume / cache-hit) the job, then polls
 * GET /api/search/[runId] every 2s to drive the stepper until the
 * results grid can render.
 *
 * With `?run=<runId>` (optional `q`): re-display mode — `SearchJob`
 * polls that saved run directly and re-renders its results without
 * starting a new job (no quota consumed). Linked from My Searches.
 *
 * Without `q` or `run`: the screen stays idle (query input + sample
 * chips) — no search starts by itself.
 */
export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q, run } = await searchParams;
  const query = q?.trim() ?? "";
  const runId = run?.trim() || undefined;

  return (
    <>
      <AppHeader />
      {/* Fine-grid background (same .hero-grid treatment as the home hero) */}
      <main className="hero-grid flex-1 w-full flex flex-col">
        <div className="max-w-7xl w-full mx-auto px-gutter-lg py-section flex flex-col">
          <SearchJob query={query} runId={runId} />
        </div>
      </main>
      <AppFooter />
    </>
  );
}
