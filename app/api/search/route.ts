import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runSearchPipeline } from "@/lib/pipeline/run-search";
import { pipelineKeyFor } from "@/lib/pipeline/llm";
import { STEP_FIND } from "@/lib/pipeline/steps";

export const dynamic = "force-dynamic";

/**
 * POST /api/search — start (or resume) an AI research job.
 *
 * Response shapes:
 *  202 { runId, started: true }            — new run created; pipeline runs
 *                                             inline in this function and the
 *                                             client polls GET /api/search/[runId]
 *  200 { runId, started: false, resumed }  — in-progress run for the same
 *                                             query (≤10 min old) is resumed
 *  200 { runId, started: false, cached: true } — completed run from the last
 *                                             24h (free, no quota consumed)
 *  401 not signed in · 429 daily quota reached · 400 bad query · 500
 */
const RESUME_WINDOW_MS = 10 * 60_000;
const CACHE_WINDOW_MS = 24 * 3600_000;

function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

/** ilike is a LIKE match — strip its wildcards from user input. */
function likeSafe(q: string): string {
  return q.replace(/[%_]/g, "");
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });

  let query = "";
  try {
    const body = (await req.json()) as { query?: unknown };
    query = String(body?.query ?? "").trim().slice(0, 80);
  } catch {
    /* fall through to 400 */
  }
  if (!query) {
    return NextResponse.json({ error: "query is required (1–80 chars)" }, { status: 400 });
  }

  // 1) Resume a live in-progress run for this query — refreshes are free.
  const { data: inProgress } = await supabase
    .from("search_runs")
    .select("id, updated_at")
    .eq("user_id", user.id)
    .eq("status", "in-progress")
    .filter("query", "ilike", likeSafe(query))
    .order("updated_at", { ascending: false })
    .limit(1);
  const live = inProgress?.[0];
  if (live && Date.now() - new Date(live.updated_at).getTime() < RESUME_WINDOW_MS) {
    return NextResponse.json({ runId: live.id, started: false, resumed: true });
  }

  // 2) 24h cache — a finished run for the same query is free.
  const { data: cached } = await supabase
    .from("search_runs")
    .select("id, updated_at")
    .eq("user_id", user.id)
    .eq("status", "completed")
    .filter("query", "ilike", likeSafe(query))
    .order("updated_at", { ascending: false })
    .limit(1);
  const fresh = cached?.[0];
  if (fresh && Date.now() - new Date(fresh.updated_at).getTime() < CACHE_WINDOW_MS) {
    return NextResponse.json({ runId: fresh.id, started: false, cached: true });
  }

  // 3) Daily quota (UTC-day rollover resets searches_today).
  const today = utcToday();
  const { data: settings } = await supabase
    .from("app_settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  const limit = settings?.daily_limit ?? 3;
  const used = settings?.last_search_day === today ? settings.searches_today : 0;
  if (used >= limit) {
    return NextResponse.json(
      {
        error: "quota",
        message:
          limit === 3
            ? "You've used all 3 free AI searches for today. Add your own API key in Settings for 10/day, or try again tomorrow."
            : `You've used all ${limit} AI searches for today — try again tomorrow.`,
      },
      { status: 429 }
    );
  }

  // 4) Create the run row, then charge the quota. (Race between two
  //     concurrent POSTs can over-count by one — acceptable for v1.)
  const { data: run, error: runErr } = await supabase
    .from("search_runs")
    .insert({
      user_id: user.id,
      query,
      status: "in-progress",
      current_step: STEP_FIND,
      step_detail: "Finding comparable listings…",
    })
    .select("id")
    .single();
  if (runErr || !run) {
    console.error("[productpulse:search] run insert failed:", runErr?.message);
    return NextResponse.json({ error: "could not create the search run" }, { status: 500 });
  }

  await supabase.from("app_settings").upsert({
    user_id: user.id,
    searches_today: used + 1,
    last_search_day: today,
    // first-time users (row created by the on_auth_user_created trigger, or
    // not yet): keep the tier default of 3/day unless it already exists
    ...(settings ? {} : { daily_limit: limit }),
  });

  // Keep only the 3 most recent runs (My Searches shows exactly these).
  // In-progress runs are exempt — a live stepper may still be polling them;
  // search_results / playbooks cascade-delete with their run (migration 0001).
  const { data: recent } = await supabase
    .from("search_runs")
    .select("id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(3);
  if (recent && recent.length === 3) {
    const { error: pruneErr } = await supabase
      .from("search_runs")
      .delete()
      .eq("user_id", user.id)
      .neq("status", "in-progress")
      .lt("created_at", recent[2].created_at);
    if (pruneErr) console.error("[productpulse:search] history prune failed:", pruneErr.message);
  }

  // 5) Fire the pipeline without awaiting — it updates search_runs as it
  //    goes and the client polls. Needs vercel.json maxDuration headroom.
  //    The user's BYO key (if any) drives the LLM calls instead of the app tier.
  const pipelineKey = await pipelineKeyFor(supabase, user.id);
  void runSearchPipeline(supabase, run.id, query, user.id, pipelineKey);

  return NextResponse.json({ runId: run.id, started: true }, { status: 202 });
}
