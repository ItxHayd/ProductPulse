import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { EMPTY_PLAYBOOK } from "@/lib/pipeline/scoring";
import type { PollState } from "@/lib/pipeline/steps";
import type { Database } from "@/lib/supabase/database";
import type { Playbook, Product, SupplierSource, Trend } from "@/lib/types";

export const dynamic = "force-dynamic";

type ResultRow = Database["public"]["Tables"]["search_results"]["Row"];
type PlaybookSel = { result_id: string; content: unknown };

function supplierOf(s: string): SupplierSource {
  if (s === "AliExpress") return "AliExpress";
  if (s === "GeekBuying") return "GeekBuying";
  return "CJ Dropshipping";
}

/** Assemble the full Product list from a run's results + cached playbooks. */
function toProducts(rows: ResultRow[], playbooks: PlaybookSel[]): Product[] {
  const byResult = new Map<string, Playbook>();
  for (const p of playbooks) byResult.set(p.result_id, p.content as unknown as Playbook);
  return rows
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((r) => ({
      id: r.id,
      name: r.name,
      image: r.image_url,
      supplier: supplierOf(r.supplier),
      supplierUrl: r.supplier_url,
      comparableUrl: r.comparable_url,
      estimates: {
        suggestedPrice: r.suggested_price,
        netProfitPerUnit: r.net_profit_per_unit,
        marginPct: r.margin_pct,
      },
      opportunityScore: r.opportunity_score,
      competitionScore: r.competition_score,
      trend: r.trend as unknown as Trend,
      playbook: byResult.get(r.id) ?? EMPTY_PLAYBOOK,
    }));
}

/**
 * GET /api/search/[runId] — poll a research job.
 *
 * Runs in the caller's session; RLS scopes every read to the owner (the
 * results/playbooks policies are run-ownership scoped, migration 0001).
 * The search page polls this every ~2s and drives the stepper from
 * `currentStep` / `stepDetail` until `status` leaves "in-progress".
 */
export async function GET(_req: Request, ctx: { params: Promise<{ runId: string }> }) {
  const { runId } = await ctx.params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new NextResponse("Sign in required", { status: 401 });

  const { data: run, error } = await supabase
    .from("search_runs")
    .select("*")
    .eq("id", runId)
    .maybeSingle();
  if (error) {
    console.error("[productpulse:poll] run load failed:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  // 404 if missing or not owned (defense-in-depth on top of RLS).
  if (!run || run.user_id !== user.id) {
    return NextResponse.json({ error: "run not found" }, { status: 404 });
  }

  if (run.status === "in-progress") {
    return NextResponse.json({
      status: "in-progress",
      currentStep: run.current_step,
      stepDetail: run.step_detail,
      query: run.query,
      resultsCount: null,
      topProduct: null,
      products: [],
    } satisfies PollState);
  }

  if (run.status === "failed") {
    return NextResponse.json({
      status: "failed",
      currentStep: 5,
      stepDetail: null,
      query: run.query,
      resultsCount: null,
      topProduct: null,
      products: [],
    } satisfies PollState);
  }

  // Completed — load the results and their cached playbooks.
  const { data: resultRows } = await supabase
    .from("search_results")
    .select("*")
    .eq("run_id", runId)
    .order("position", { ascending: true });

  let products: Product[] = [];
  if (resultRows && resultRows.length > 0) {
    const ids = resultRows.map((r) => r.id);
    const { data: pbRows } = await supabase
      .from("playbooks")
      .select("result_id, content")
      .in("result_id", ids);
    products = toProducts(resultRows, pbRows ?? []);
  }

  return NextResponse.json({
    status: "completed",
    currentStep: 5,
    stepDetail: null,
    query: run.query,
    resultsCount: run.results_count ?? products.length,
    topProduct: run.top_product ?? products[0]?.name ?? null,
    products,
  } satisfies PollState);
}
