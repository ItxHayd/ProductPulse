/**
 * Daily Picks — the 10 "Today's Winning Products" shown on the home page
 * to everyone, including anonymous visitors. A Vercel cron (~06:00 UTC)
 * POSTs /api/cron/daily-picks, which calls generateDailyPicks() and
 * publishDailyPicks(): one LLM call for ten candidates, deterministic
 * scoring (scoring.ts, never the LLM), a second LLM call for playbooks,
 * then an upsert into public.daily_picks via the service-role client.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database";
import type { Product } from "@/lib/types";
import {
  findDailyPicks,
  PipelineError,
  writePlaybooks,
  type CandidateProduct,
} from "./llm";
import {
  EMPTY_PLAYBOOK,
  marginPctFor,
  netProfitFor,
  opportunityFor,
  safeTone,
  suggestedPriceFor,
  trendFor,
  type SubScores,
} from "./scoring";
import { PRODUCT_IMAGES } from "./run-search";

type Client = SupabaseClient<Database>;

const FALLBACK_IMAGE = PRODUCT_IMAGES[PRODUCT_IMAGES.length - 1];

function validSupplier(s: string): "CJ Dropshipping" | "AliExpress" {
  return s === "AliExpress" ? "AliExpress" : "CJ Dropshipping";
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function buildProduct(
  c: CandidateProduct,
  i: number,
  pickDate: string,
  sub: SubScores,
  playbook: Product["playbook"]
): Product {
  const price = suggestedPriceFor(c.unit_cost, c.suggested_price);
  const net = netProfitFor(price, c.unit_cost, c.shipping_per_unit);
  const margin = marginPctFor(price, net);
  return {
    id: `${pickDate}-${i + 1}-${slugify(c.name)}`,
    name: c.name,
    image: c.image || FALLBACK_IMAGE,
    supplier: validSupplier(c.supplier),
    supplierUrl: c.supplier_url,
    comparableUrl: c.comparable_url,
    estimates: { suggestedPrice: price, netProfitPerUnit: net, marginPct: margin },
    opportunityScore: opportunityFor(margin, sub),
    competitionScore: c.competition,
    trend: trendFor(c.trend_change_pct),
    playbook,
    rankLabel: `Today\u2019s #${i + 1} Daily Pick`,
  };
}

/** Today's date as YYYY-MM-DD in UTC (the cron's calendar). */
export function todayPickDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Generate the ten picks: LLM candidates → deterministic scoring →
 * playbooks. App-tier LLM only (no user BYO key involved).
 */
export async function generateDailyPicks(): Promise<Product[]> {
  const candidates = await findDailyPicks(PRODUCT_IMAGES);

  // Same deterministic math as the search pipeline — card numbers are
  // always computed here, never by the LLM.
  const scored = candidates
    .map((c) => {
      const price = suggestedPriceFor(c.unit_cost, c.suggested_price);
      const net = netProfitFor(price, c.unit_cost, c.shipping_per_unit);
      const margin = marginPctFor(price, net);
      const sub: SubScores = {
        demand: c.demand,
        viral: c.viral,
        competition: c.competition,
        ship: c.ship,
      };
      return { c, price, net, sub, opportunity: opportunityFor(margin, sub) };
    })
    .sort((a, b) => b.opportunity - a.opportunity);

  const blocks = await writePlaybooks(
    scored.map((s) => ({
      name: s.c.name,
      supplier: validSupplier(s.c.supplier),
      price: s.price,
      net: s.net,
      margin: Math.round(
        s.price > 0 ? (s.net / s.price) * 100 : 0
      ),
      trendPct: s.c.trend_change_pct,
    }))
  );

  const pickDate = todayPickDate();
  return scored.map((s, i) => {
    const b = blocks.find((x) => x.product_index === i) ?? blocks[i];
    const playbook = b
      ? {
          bestMarket: b.best_market,
          targetCustomer: b.target_customer,
          pricePosition: b.price_position,
          angles: b.angles,
          seasonality: b.seasonality,
          riskFlags: b.risk_flags.map((r) => ({ label: r.label, tone: safeTone(r.tone) })),
        }
      : EMPTY_PLAYBOOK;
    return buildProduct(s.c, i, pickDate, s.sub, playbook);
  });
}

/**
 * Upsert the generated picks into daily_picks (unique on
 * pick_date+position, so a re-run on the same day overwrites cleanly).
 * Uses the service-role client: anon/authenticated have no write access.
 */
export async function publishDailyPicks(products: Product[]): Promise<number> {
  const { createServiceClient } = await import("@/lib/supabase/service");
  const supabase = createServiceClient();
  const pickDate = todayPickDate();

  const { error } = await supabase.from("daily_picks").upsert(
    products.map((p, i) => ({
      pick_date: pickDate,
      position: i + 1,
      product: p as unknown as NonNullable<Json>,
    })),
    { onConflict: "pick_date,position" }
  );
  if (error) throw new PipelineError(`upserting daily_picks: ${error.message}`);
  return products.length;
}

/**
 * Today's picks for the home page — public read (anon or session),
 * newest day first, positions 1–10.
 */
export async function fetchTodayPicks(supabase: Client): Promise<Product[]> {
  const { data, error } = await supabase
    .from("daily_picks")
    .select("product")
    .eq("pick_date", todayPickDate())
    .order("position", { ascending: true })
    .limit(10);
  if (error) throw new PipelineError(`reading daily_picks: ${error.message}`);
  return (data ?? [])
    .map((row) => row.product as unknown as Product)
    .filter((p) => p && typeof p.name === "string" && p.id);
}

/** How many picks exist for today — the cron skips when already full. */
export async function countTodayPicks(supabase: Client): Promise<number> {
  const { count, error } = await supabase
    .from("daily_picks")
    .select("id", { count: "exact", head: true })
    .eq("pick_date", todayPickDate());
  if (error) throw new PipelineError(`counting daily_picks: ${error.message}`);
  return count ?? 0;
}
