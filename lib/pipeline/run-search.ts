/**
 * The AI research job — runs inline in the POST /api/search route handler
 * (fired without awaiting, so the client gets the runId back immediately
 * and polls GET /api/search/[runId]).
 *
 * Step 1 pulls live listings from AliExpress and GeekBuying for the query
 * (real products, images, prices, URLs) and the LLM scores each one
 * (steps 1–3 read off that). Step 4 is deterministic scoring (scoring.ts),
 * step 5 is the playbook call. After every step the run row's
 * current_step/step_detail is updated so the client stepper has live state
 * to render. All writes go through the user's own session — RLS owns
 * enforcement (migration 0002).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database";
import type { Playbook } from "@/lib/types";
import {
  findProductsFor,
  PipelineError,
  type CandidateProduct,
  type PipelineKey,
  writePlaybooks,
  type PlaybookBlock,
} from "./llm";
import {
  EMPTY_PLAYBOOK,
  marginPctFor,
  netProfitFor,
  opportunityFor,
  safeTone,
  suggestedPriceFor,
  trendFor,
} from "./scoring";
import { STEP_COST, STEP_DONE, STEP_DEMAND, STEP_FIND, STEP_PLAYBOOK, STEP_SCORE } from "./steps";

type Client = SupabaseClient<Database>;

/** Local images the LLM may attach to a product (public/images/*). */
export const PRODUCT_IMAGES = [
  "/images/my-searches/product-1.jpg",
  "/images/my-searches/product-2.jpg",
  "/images/my-searches/product-3.jpg",
  "/images/my-searches/product-4.jpg",
  "/images/home/product-1.jpg",
  "/images/home/product-2.jpg",
  "/images/home/product-3.jpg",
  "/images/sign-in/product-1.jpg",
];

const FALLBACK_IMAGE = PRODUCT_IMAGES[PRODUCT_IMAGES.length - 1];

function validSupplier(s: string): "CJ Dropshipping" | "AliExpress" | "GeekBuying" {
  if (s === "AliExpress") return "AliExpress";
  if (s === "GeekBuying") return "GeekBuying";
  return "CJ Dropshipping";
}

/** Refund one search credit when a pipeline run fails, so users are not
 * charged for a search that returned no results. Safe to call more than
 * once (guards against going negative and against off-day rolls). */
async function refundQuota(
  supabase: Client,
  userId: string
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const { data: settings } = await supabase
    .from("app_settings")
    .select("searches_today, last_search_day")
    .eq("user_id", userId)
    .maybeSingle();
  if (!settings) return;
  if (settings.last_search_day !== today) return;
  if (!(settings.searches_today > 0)) return;
  await supabase
    .from("app_settings")
    .update({ searches_today: settings.searches_today - 1 })
    .eq("user_id", userId);
}

function fmtUsd(v: number): string {
  return v >= 10 ? v.toFixed(0) : v.toFixed(1);
}

async function setStep(supabase: Client, runId: string, step: number, detail: string | null): Promise<void> {
  await supabase
    .from("search_runs")
    .update({ current_step: step, step_detail: detail })
    .eq("id", runId);
}

function playbookContent(blocks: PlaybookBlock[], i: number): Playbook {
  const b = blocks.find((x) => x.product_index === i) ?? blocks[i];
  if (!b) return EMPTY_PLAYBOOK;
  return {
    bestMarket: b.best_market,
    targetCustomer: b.target_customer,
    pricePosition: b.price_position,
    angles: b.angles,
    seasonality: b.seasonality,
    riskFlags: b.risk_flags.map((r) => ({ label: r.label, tone: safeTone(r.tone) })),
  };
}

/**
 * Run the pipeline. `userId` scopes the app_settings read for the BYO key;
 * `byo` is the already-resolved provider key that drives every LLM call.
 */
export async function runSearchPipeline(
  supabase: Client,
  runId: string,
  query: string,
  userId: string,
  byo?: PipelineKey
): Promise<void> {
  try {
    // Step 1 — finding comparable listings: pull LIVE listings from
    // AliExpress and GeekBuying for the query (real names, images, prices,
    // URLs), then the LLM scores each one. Steps 2–3 read off those same
    // results.
    await setStep(supabase, runId, STEP_FIND, "Pulling live supplier listings…");
    const candidates = await findProductsFor(query, byo);

    await setStep(supabase, runId, STEP_DEMAND, "Demand & virality scored for the top matches");

    const landed = candidates.map((c) => c.unit_cost + c.shipping_per_unit);
    const lo = Math.min(...landed);
    const hi = Math.max(...landed);
    await setStep(
      supabase,
      runId,
      STEP_COST,
      `Landed quotes $${fmtUsd(lo)}–$${fmtUsd(hi)}/unit from live supplier listings`
    );

    // Step 4 — deterministic scoring (spec weights, never the LLM).
    await setStep(supabase, runId, STEP_SCORE, "Scoring opportunity vs demand, competition & margin");
    const scored = candidates
      .map((c) => {
        const price = suggestedPriceFor(c.unit_cost, c.suggested_price);
        const net = netProfitFor(price, c.unit_cost, c.shipping_per_unit);
        const margin = marginPctFor(price, net);
        const sub = {
          demand: c.demand,
          viral: c.viral,
          competition: c.competition,
          ship: c.ship,
        };
        return {
          c,
          price,
          net,
          margin,
          sub,
          opportunity: opportunityFor(margin, sub),
          trend: trendFor(c.trend_change_pct),
        };
      })
      .sort((a, b) => b.opportunity - a.opportunity);

    // Step 5 — writing the playbooks (LLM call 2).
    await setStep(supabase, runId, STEP_PLAYBOOK, "Writing market playbooks");
    const blocks = await writePlaybooks(
      scored.map((s) => ({
        name: s.c.name,
        supplier: validSupplier(s.c.supplier),
        price: s.price,
        net: s.net,
        margin: s.margin,
        trendPct: s.c.trend_change_pct,
      })),
      byo
    );

    // Persist results first (the playbooks insert policy requires the result
    // row to exist — migration 0002), then the playbooks against the ids.
    const rows = scored.map((s, i) => ({
      run_id: runId,
      position: i + 1,
      name: s.c.name,
      image_url: s.c.image || FALLBACK_IMAGE,
      supplier: validSupplier(s.c.supplier),
      supplier_url: s.c.supplier_url,
      comparable_url: s.c.comparable_url,
      suggested_price: s.price,
      net_profit_per_unit: s.net,
      margin_pct: s.margin,
      opportunity_score: s.opportunity,
      competition_score: s.c.competition,
      trend: {
        direction: s.trend.direction,
        changePct: s.trend.changePct,
        sparkline: s.trend.sparkline,
      },
    }));

    const { data: inserted, error: insErr } = await supabase
      .from("search_results")
      .insert(rows)
      .select("id");
    if (insErr) throw new PipelineError(`inserting search_results: ${insErr.message}`);
    if (!inserted) throw new PipelineError("no search_results rows returned after insert");

    // jsonb columns are typed NonNullable<Json>; the named Playbook interface
    // has no implicit index signature, so cast through unknown.
    const { error: pbErr } = await supabase.from("playbooks").insert(
      inserted.map((row, i) => ({
        result_id: row.id,
        content: playbookContent(blocks, i) as unknown as NonNullable<Json>,
      }))
    );
    if (pbErr) throw new PipelineError(`inserting playbooks: ${pbErr.message}`);

    const top = scored[0];
    const { error: doneErr } = await supabase
      .from("search_runs")
      .update({
        status: "completed",
        current_step: STEP_DONE,
        step_detail: null,
        results_count: scored.length,
        top_product: top.c.name,
        top_product_image: top.c.image || FALLBACK_IMAGE,
        top_score: top.opportunity,
      })
      .eq("id", runId);
    if (doneErr) throw new PipelineError(`completing run: ${doneErr.message}`);
  } catch (e) {
    console.error("[productpulse:search]", e);
    await refundQuota(supabase, userId);
    // Best-effort failure flag; if this write fails the run stays
    // in-progress and the client's poll timeout surfaces it instead.
    try {
      await supabase
        .from("search_runs")
        .update({ status: "failed", current_step: STEP_DONE, step_detail: null })
        .eq("id", runId);
    } catch {
      /* nothing left to do */
    }
  }
}

export type { CandidateProduct };
