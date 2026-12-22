import { createClient } from "@/lib/supabase/server";
import { searchRuns } from "@/lib/sample-data";
import type { Database } from "@/lib/supabase/database";
import type { SearchRun } from "@/lib/types";

const dateFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

type SearchRunRow = Database["public"]["Tables"]["search_runs"]["Row"];

function mapRow(row: SearchRunRow): SearchRun {
  const status: SearchRun["status"] =
    row.status === "in-progress" ? "in-progress" : row.status === "failed" ? "failed" : "completed";
  return {
    id: row.id,
    query: row.query,
    date: dateFmt.format(new Date(row.created_at)),
    resultsCount: row.results_count ?? undefined,
    topProduct: row.top_product ?? undefined,
    topProductImage: row.top_product_image ?? undefined,
    topScore: row.top_score ?? undefined,
    status,
    // Re-open the saved run itself (polls it directly — no new job, no quota).
    href: `/search?run=${row.id}&q=${encodeURIComponent(row.query)}`,
  };
}

/**
 * My Searches data for the /my-searches page.
 *
 * - Signed in: the user's 3 most recent search_runs (newest first), mapped
 *   to the domain SearchRun shape. An empty list means "genuinely no runs
 *   yet". Older runs are pruned at creation time (POST /api/search keeps
 *   only the 3 most recent).
 * - Anonymous, or on any Supabase error: falls back to the typed sample
 *   data (capped at 3) so the screen always renders (staging / pre-pipeline).
 */
export async function getMySearches(): Promise<SearchRun[]> {
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return searchRuns.slice(0, 3);

    const { data, error } = await supabase
      .from("search_runs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(3);

    if (error || !data) return searchRuns.slice(0, 3);
    return data.map(mapRow);
  } catch {
    return searchRuns.slice(0, 3);
  }
}
