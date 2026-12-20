import { AppHeader } from "@/components/app-shell";
import { SearchJob } from "@/components/search-job";

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

/**
 * /search?q=… — the live AI research screen.
 *
 * `SearchJob` (client) checks the session, POSTs /api/search to start (or
 * resume / cache-hit) the job, then polls GET /api/search/[runId] every 2s
 * to drive the stepper until the results grid can render.
 */
export default async function SearchPage({ searchParams }: SearchPageProps) {
  const { q } = await searchParams;
  const query = q?.trim() || "portable phone cooler";

  return (
    <>
      <AppHeader />
      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-lg py-section flex flex-col">
        <SearchJob query={query} />
      </main>
    </>
  );
}
