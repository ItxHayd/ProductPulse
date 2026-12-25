import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
import { scrapeAliExpress, type ScrapedListing } from "./aliexpress";
import { scrapeGeekBuying } from "./geekbuying";
import { decryptKey } from "./key-crypto";

/**
 * LLM layer — plain fetch against the providers' APIs with strict
 * JSON-schema structured outputs (no SDK dependency).
 *
 * Provider routing (completeJSON):
 *  · "app"     — the app's own OPENAI_API_KEY, powers the free 3/day tier.
 *  · "openai"  — the user's BYO OpenAI key (encrypted at rest, decrypted
 *                here just in time).
 *  · "anthropic" — the user's BYO Anthropic key via the Messages API.
 *  · "gemini"  — the user's BYO Gemini key via generateContent structured
 *                outputs (responseSchema).
 */
export class PipelineError extends Error {}

export interface PipelineKey {
  provider: "app" | "openai" | "anthropic" | "gemini";
  /** Present for provider "openai"/"anthropic"/"gemini" — the decrypted BYO key. */
  key?: string;
}

const OPENAI_BASE = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
const ANTHROPIC_BASE = "https://api.anthropic.com/v1";
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export function getOpenaiModel(): string {
  return process.env.OPENAI_MODEL || "auto";
}

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514";
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
}

/**
 * Convert a draft JSON schema (as used by the OpenAI strict mode) into the
 * Gemini structured-outputs `responseSchema` shape: `type` in uppercase,
 * `enum` kept as `enum`, properties as a `{name: schema}` map,
 * items kept; anything Gemini does not understand (e.g. `minLength`,
 * `minimum`, `additionalProperties`) is dropped.
 */
function toGeminiSchema(schema: JsonSchema): Record<string, unknown> {
  const g: Record<string, unknown> = {};
  const t = String(schema.type ?? "string").toUpperCase();
  g.type =
    t === "OBJECT" || t === "ARRAY" || t === "INTEGER" || t === "NUMBER" || t === "BOOLEAN"
      ? t
      : "STRING";
  if (schema.enum) g.enum = schema.enum;
  if (Array.isArray(schema.required)) g.required = schema.required;
  if (schema.properties && typeof schema.properties === "object") {
    g.properties = Object.fromEntries(
      Object.entries(schema.properties).map(([name, sub]) => [
        name,
        toGeminiSchema(sub as JsonSchema),
      ])
    );
  }
  if (schema.items && typeof schema.items === "object") {
    g.items = toGeminiSchema(schema.items);
  }
  return g;
}

/**
 * Resolve which provider/key a run uses: the user's BYO key when one is
 * stored in app_settings (decrypted server-side), otherwise the app tier.
 */
export async function pipelineKeyFor(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<PipelineKey> {
  const { data: settings } = await supabase
    .from("app_settings")
    .select("tier, byo_provider, byo_key_encrypted")
    .eq("user_id", userId)
    .maybeSingle();
  if (settings?.tier === "byo" && settings.byo_key_encrypted && settings.byo_provider) {
    try {
      const provider = settings.byo_provider === "anthropic"
        ? "anthropic"
        : settings.byo_provider === "gemini"
          ? "gemini"
          : "openai";
      return {
        provider,
        key: decryptKey(settings.byo_key_encrypted),
      };
    } catch (e) {
      console.warn("[productpulse:keys] BYO key decrypt failed — falling back to app tier:", e);
    }
  }
  return { provider: "app" };
}

interface JsonSchema {
  type: string;
  properties?: Record<string, JsonSchema | unknown>;
  items?: JsonSchema;
  required?: string[];
  additionalProperties?: boolean;
  [k: string]: unknown;
}

interface CompleteArgs {
  system: string;
  user: string;
  schemaName: string;
  schema: JsonSchema;
  maxTokens?: number;
  byo?: PipelineKey;
}

function openaiKey(byo?: PipelineKey): string | undefined {
  if (byo && byo.provider === "openai") return byo.key;
  return process.env.OPENAI_API_KEY;
}

function assertOpenaiKey(byo?: PipelineKey): void {
  if (openaiKey(byo)) return;
  if (byo && byo.provider === "openai") {
    throw new PipelineError(
      "Your saved OpenAI key looks incomplete — re-save it in Settings."
    );
  }
  throw new PipelineError(
    "No LLM provider configured: set GEMINI_API_KEY or OPENAI_API_KEY (see .env.example), then redeploy."
  );
}

/** One OpenAI/Anthropic/Gemini call, response constrained to the given schema. */
async function completeJSON<T>(args: CompleteArgs): Promise<T> {
  if (args.byo?.provider === "anthropic") {
    return completeAnthropic<T>(args);
  }
  if (args.byo?.provider === "gemini") {
    return completeGemini<T>(args);
  }
  // App tier (the Daily Picks cron and the free 3/day search): the call
  // carries no BYO key (byo is undefined or { provider: "app" }). Prefer an
  // app-level GEMINI_API_KEY over the OpenAI key when one is configured, so
  // the whole app tier runs on Gemini's free quota — which also lets Vercel
  // deploy without a public OpenAI key (the local freellmapi proxy is
  // unreachable from Vercel's edge).
  const isAppTier = args.byo == null || args.byo.provider === "app";
  if (isAppTier && process.env.GEMINI_API_KEY) {
    return completeGemini<T>({
      ...args,
      byo: { provider: "gemini", key: process.env.GEMINI_API_KEY },
    });
  }
  assertOpenaiKey(args.byo);

  const res = await fetch(`${OPENAI_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${openaiKey(args.byo)}`,
    },
    body: JSON.stringify({
      model: getOpenaiModel(),
      temperature: 0,
      max_tokens: args.maxTokens ?? 1600,
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.user },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: args.schemaName, strict: true, schema: args.schema },
      },
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new PipelineError(
      res.status === 401
        ? "Your API key was rejected (401) — check it in your provider dashboard."
        : `OpenAI ${res.status}: ${body.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new PipelineError(`OpenAI returned unparseable JSON: ${raw.slice(0, 200)}`);
  }
}

/**
 * One Anthropic Messages call (BYO keys only) with strict structured
 * outputs: a required tool whose input schema is the target schema, with
 * tool_choice forcing the model to answer as that tool's input.
 */
async function completeAnthropic<T>(args: CompleteArgs): Promise<T> {
  if (!args.byo?.key) {
    throw new PipelineError("No Anthropic key is available — re-save your key in Settings.");
  }
  const res = await fetch(`${ANTHROPIC_BASE}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true", // serverless CORS allow
      Authorization: `Bearer ${args.byo.key}`,
    },
    body: JSON.stringify({
      model: getAnthropicModel(),
      max_tokens: args.maxTokens ?? 1600,
      system: args.system,
      tools: [
        {
          name: args.schemaName,
          description: "Answer strictly with this structured object. No commentary.",
          input_schema: args.schema as Record<string, unknown>,
        },
      ],
      tool_choice: { type: "tool", name: args.schemaName },
      messages: [{ role: "user", content: args.user }],
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new PipelineError(
      res.status === 401
        ? "Your Anthropic API key was rejected (401) — check it in your provider dashboard."
        : `Anthropic ${res.status}: ${body.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as {
    content?: Array<{ type: string; input?: Record<string, unknown> }>;
  };
  const block = (data.content ?? []).find((b) => b.type === "tool_use");
  if (!block?.input) {
    throw new PipelineError("Anthropic returned no structured tool_use block");
  }
  return block.input as T;
}

// ---------------------------------------------------------------------------
// Call 1 — "finding comparable listings" + demand + supplier cost (steps 1–3)
// ---------------------------------------------------------------------------

export interface CandidateProduct {
  name: string;
  supplier: string; // "CJ Dropshipping" | "AliExpress" | "GeekBuying" — validated in the pipeline
  supplier_url: string;
  comparable_url: string;
  /** Sourcing (wholesale) price in USD. */
  unit_cost: number;
  /** Per-unit shipping to the US in USD. */
  shipping_per_unit: number;
  suggested_price: number;
  demand: number; // 0–100
  viral: number; // 0–100
  competition: number; // 0–100, higher = more saturated
  ship: number; // 0–100 ship-friendliness
  /** Estimated change in 90-day search interest, e.g. +64 / -12. */
  trend_change_pct: number;
  /** The listing's own CDN image URL (both scrapers guarantee it). */
  image: string;
}

/**
 * Strict scoring schema — one entry per scraped listing. The LLM never
 * invents products here: names, images and prices all come from the live
 * AliExpress data; the model only estimates the market scores per index.
 */
const listingScoringSchema = (count: number): JsonSchema => ({
  type: "object",
  additionalProperties: false,
  properties: {
    scores: {
      type: "array",
      minItems: count,
      maxItems: count,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          index: { type: "integer", minimum: 0, maximum: count - 1 },
          demand: { type: "integer", minimum: 0, maximum: 100 },
          viral: { type: "integer", minimum: 0, maximum: 100 },
          competition: { type: "integer", minimum: 0, maximum: 100 },
          ship: { type: "integer", minimum: 0, maximum: 100 },
          trend_change_pct: { type: "integer", minimum: -100, maximum: 300 },
          shipping_per_unit: { type: "number", minimum: 0, maximum: 200 },
          suggested_price: { type: "number", minimum: 0.01, maximum: 2000 },
        },
        required: [
          "index",
          "demand",
          "viral",
          "competition",
          "ship",
          "trend_change_pct",
          "shipping_per_unit",
          "suggested_price",
        ],
      },
    },
  },
  required: ["scores"],
});

/** Number of live listings pulled per query. */
const LISTINGS_PER_QUERY = 3;

/**
 * Find the candidate products for a user query.
 *
 * Two stages:
 *  1. Live data — scrape real listings for the query from both AliExpress
 *     and GeekBuying in parallel (names, images, prices, sold counts, item
 *     URLs). Same product on both brands → the AliExpress listing wins
 *     (it carries sold/rating signals GeekBuying's search pages don't
 *     have). If both come back empty the run fails with a clear message
 *     rather than inventing products; a single empty brand does not.
 *  2. LLM estimates — one structured call that scores each real listing
 *     per index (demand / viral / competition / ship / trend) plus the
 *     shipping estimate and suggested retail price.
 */
export async function findProductsFor(
  query: string,
  byo?: PipelineKey
): Promise<CandidateProduct[]> {
  const [aliexpress, geekBuying] = await Promise.all([
    scrapeAliExpress(query, LISTINGS_PER_QUERY),
    scrapeGeekBuying(query, LISTINGS_PER_QUERY),
  ]);

  // Dedupe on the normalized name; AliExpress listings are inserted first
  // so they win any same-product collision across the two brands.
  const byName = new Map<string, ScrapedListing>();
  for (const l of [...aliexpress, ...geekBuying]) {
    const key = l.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!byName.has(key)) byName.set(key, l);
  }
  const listings = [...byName.values()];

  if (listings.length === 0) {
    throw new PipelineError(
      "Couldn't pull live supplier listings for this query — the supplier sites may be temporarily blocking automated requests. Try again in a few minutes."
    );
  }

  const scores = await scoreListings(query, listings, byo);

  return listings.map((l, i) => {
    const s = scores[i]!;
    return {
      name: l.name,
      supplier: l.supplier,
      supplier_url: l.url,
      comparable_url: l.searchUrl,
      unit_cost: l.priceUsd,
      shipping_per_unit: s.shipping_per_unit,
      suggested_price: s.suggested_price,
      demand: s.demand,
      viral: s.viral,
      competition: s.competition,
      ship: s.ship,
      trend_change_pct: s.trend_change_pct,
      image: l.image,
    };
  });
}

interface ListingScores {
  index: number;
  demand: number;
  viral: number;
  competition: number;
  ship: number;
  trend_change_pct: number;
  shipping_per_unit: number;
  suggested_price: number;
}

/** Ask the LLM to estimate scores for each scraped listing (by index). */
async function scoreListings(
  query: string,
  listings: ScrapedListing[],
  byo?: PipelineKey
): Promise<ListingScores[]> {
  const out = await completeJSON<{ scores: ListingScores[] }>({
    system: [
      "You are ProductPulse, a dropshipping product-research engine.",
      "You research products for dropshippers who run their own DTC/Shopify stores (NOT Amazon FBA).",
      "You are given real supplier listings pulled live from AliExpress or GeekBuying —",
      "never invent products, prices or images.",
      "All numbers are realistic estimates for the US/EU market; keep prices in USD.",
      "You always answer with strict JSON matching the schema — no commentary.",
    ].join(" "),
    user: [
      `Query: "${query}"`,
      "",
      "Live supplier listings (in index order):",
      JSON.stringify(
        listings.map((l, i) => ({
          index: i,
          source: l.supplier,
          name: l.name,
          price_usd: l.priceUsd,
          // GeekBuying search pages don't expose these; sold 0 / rating null
          // there means "not disclosed", not "zero sales".
          sold: l.sold,
          rating: l.rating,
        }))
      ),
      "",
      "For each listing, return one score entry with the matching index:",
      "- demand: 0–100 current demand strength for this kind of product.",
      "- viral: 0–100 social/TikTok momentum.",
      "- competition: 0–100 where higher means MORE saturated (many low-quality sellers).",
      "- ship: 0–100 ship-friendliness (light, not fragile, no batteries/liquids).",
      "- trend_change_pct: estimated change in search interest over the trailing 90 days.",
      "- shipping_per_unit: realistic ePacket/standard shipping to the US in USD.",
      "- suggested_price: the retail price you would recommend (typically 2.5–3.5× the sourcing price).",
      "",
      "Return JSON only.",
    ].join("\n"),
    schemaName: "productpulse_listing_scores",
    schema: listingScoringSchema(listings.length),
    byo,
  });

  const byIndex = (out.scores ?? []).filter(
    (s) => s && typeof s.index === "number" && s.index >= 0 && s.index < listings.length
  );
  const aligned = listings.map((_, i) => byIndex.find((s) => s.index === i));
  if (aligned.some((s) => !s)) {
    throw new PipelineError("Score service returned incomplete scores for the listings");
  }
  return aligned as ListingScores[];
}

// ---------------------------------------------------------------------------
// Cron variant — "Today's Winning Products" daily picks (live data)
// ---------------------------------------------------------------------------

/**
 * Cron variant — the 10 "Today's Winning Products" picks. No user query:
 * instead of inventing products, the same live-scrape pattern as
 * findProductsFor is reused — a rotating set of trending niche queries is
 * scraped live on both AliExpress and GeekBuying in parallel (real names,
 * CDN images, prices, sold counts, item URLs), deduped into one pool
 * (AliExpress wins same-product collisions), and the LLM only scores each
 * listing by index in small strict chunks (the free-tier LLM router drops
 * large strict schemas with a 502, but 4-listing chunks complete reliably
 * in a few seconds). A failed scoring chunk is dropped, never fatal: the
 * pool outnumbers the ten picks. The caller (generateDailyPicks in
 * daily-picks.ts) ranks the scored candidates by deterministic opportunity
 * and takes the top ten. Runs on the app tier only (no BYO).
 */
const DAILY_PICKS_TOTAL = 10;

/** Trending DTC niches — the scrape pool always spans different product
 * families. Rotated by UTC day so consecutive days cover different niches. */
const DAILY_PICK_NICHE_QUERIES = [
  "kitchen gadgets",
  "pet products",
  "home organization",
  "beauty tools",
  "fitness equipment",
  "phone accessories",
  "car accessories",
  "gaming accessories",
  "desk accessories",
  "self care",
  "yoga accessories",
  "outdoor camping gear",
];

/** Niches scraped per round; a second round tops up a thin pool. */
const NICHES_PER_ROUND = 5;
/** Live listings pulled per niche, per brand. */
const LISTINGS_PER_NICHE = 4;
/** The pool is capped to the best movers before scoring (LLM cost). */
const SCORING_POOL = 14;
/** One strict scoring chunk (4 listings × 8 fields) — small enough that the
 * free-tier router completes it reliably. */
const SCORING_CHUNK = 4;

/** All niches, rotated by UTC day. */
function dailyNicheQueries(): string[] {
  const start = Math.floor(Date.now() / 86_400_000) % DAILY_PICK_NICHE_QUERIES.length;
  return DAILY_PICK_NICHE_QUERIES.map(
    (_, i) => DAILY_PICK_NICHE_QUERIES[(start + i) % DAILY_PICK_NICHE_QUERIES.length]
  );
}

/** Scrape one niche round: both brands per niche, all in parallel. */
async function scrapeNicheRound(niches: string[]): Promise<ScrapedListing[]> {
  const pairs = await Promise.all(
    niches.map((q) =>
      Promise.all([
        scrapeAliExpress(q, LISTINGS_PER_NICHE),
        scrapeGeekBuying(q, LISTINGS_PER_NICHE),
      ])
    )
  );
  // AliExpress listings first, so they win any same-product name collision
  // in the dedupe (they carry sold/rating signals GeekBuying search pages
  // don't have).
  return pairs.flatMap(([aliexpress, geekBuying]) => [...aliexpress, ...geekBuying]);
}

function listingToCandidate(l: ScrapedListing, s: ListingScores): CandidateProduct {
  return {
    name: l.name,
    supplier: l.supplier,
    supplier_url: l.url,
    comparable_url: l.searchUrl,
    unit_cost: l.priceUsd,
    shipping_per_unit: s.shipping_per_unit,
    suggested_price: s.suggested_price,
    demand: s.demand,
    viral: s.viral,
    competition: s.competition,
    ship: s.ship,
    trend_change_pct: s.trend_change_pct,
    image: l.image,
  };
}

export async function findDailyPicksLive(): Promise<CandidateProduct[]> {
  const allNiches = dailyNicheQueries();
  let nichesScraped = allNiches.slice(0, NICHES_PER_ROUND);
  let pool = await scrapeNicheRound(nichesScraped);
  if (pool.length < DAILY_PICKS_TOTAL) {
    // Thin round (a brand blocking, or niches with few matches) — top up
    // with the next set of niches.
    nichesScraped = allNiches.slice(0, NICHES_PER_ROUND * 2);
    pool = pool.concat(
      await scrapeNicheRound(allNiches.slice(NICHES_PER_ROUND, NICHES_PER_ROUND * 2))
    );
  }

  // Dedupe on the normalized name, exactly like findProductsFor.
  const byName = new Map<string, ScrapedListing>();
  for (const l of pool) {
    const key = l.name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (!byName.has(key)) byName.set(key, l);
  }
  const listings = [...byName.values()];
  if (listings.length < DAILY_PICKS_TOTAL) {
    throw new PipelineError(
      "daily picks: couldn't pull enough live supplier listings — the supplier sites may be temporarily blocking automated requests. Retry the cron."
    );
  }

  // Score only the best movers (AliExpress carries real sold counts;
  // GeekBuying's listings have none, so they sink to the bottom here).
  const capped = [...listings].sort((a, b) => b.sold - a.sold).slice(0, SCORING_POOL);
  const context = `Daily picks — trending niches today: ${nichesScraped.join(", ")}`;

  // Small strict chunks, one retry each; a chunk that still fails is
  // dropped — the pool (SCORING_POOL) outnumbers the ten picks needed.
  const scored: CandidateProduct[] = [];
  let lastScoringError: unknown;
  for (let i = 0; i < capped.length; i += SCORING_CHUNK) {
    const chunk = capped.slice(i, i + SCORING_CHUNK);
    let chunkScores: ListingScores[] | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        chunkScores = await scoreListings(context, chunk);
        lastScoringError = undefined;
        break;
      } catch (e) {
        lastScoringError = e; /* retry, then drop the chunk */
      }
    }
    if (chunkScores) {
      const cs = chunkScores;
      scored.push(...chunk.map((l, j) => listingToCandidate(l, cs[j])));
    } else {
      // Surface the root cause in runtime logs — without this, a dead LLM
      // key or a bad model just shows up as "0 of N listings scored".
      console.error("[productpulse:scoring] chunk dropped:", lastScoringError);
    }
  }

  if (scored.length < DAILY_PICKS_TOTAL) {
    throw new PipelineError(
      `daily picks: ${scored.length} of ${DAILY_PICKS_TOTAL} listings scored — retry the cron` +
        (lastScoringError ? ` (last LLM error: ${String((lastScoringError as { message?: string }).message ?? lastScoringError)})` : "")
    );
  }
  return scored;
}

// ---------------------------------------------------------------------------
// Call 2 — "writing playbook" (step 5): Market Playbook per product
// ---------------------------------------------------------------------------

export interface PlaybookBlock {
  product_index: number;
  best_market: string;
  target_customer: string;
  price_position: string;
  angles: string[];
  seasonality: string;
  risk_flags: Array<{ label: string; tone: string }>;
}

export interface PlaybookInput {
  name: string;
  supplier: string;
  price: number;
  net: number;
  margin: number;
  trendPct: number;
}

const playbookSchema = (count: number): JsonSchema => ({
  type: "object",
  additionalProperties: false,
  properties: {
    playbooks: {
      type: "array",
      minItems: count,
      maxItems: count,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          product_index: { type: "integer", minimum: 0, maximum: count - 1 },
          best_market: { type: "string", minLength: 3, maxLength: 120 },
          target_customer: { type: "string", minLength: 3, maxLength: 160 },
          price_position: { type: "string", minLength: 3, maxLength: 160 },
          angles: {
            type: "array",
            minItems: 1,
            maxItems: 3,
            items: { type: "string", minLength: 5, maxLength: 120 },
          },
          seasonality: { type: "string", minLength: 3, maxLength: 60 },
          risk_flags: {
            type: "array",
            minItems: 1,
            maxItems: 3,
            items: {
              type: "object",
              additionalProperties: false,
              properties: {
                label: { type: "string", minLength: 3, maxLength: 80 },
                tone: { type: "string", enum: ["neutral", "positive", "danger"] },
              },
              required: ["label", "tone"],
            },
          },
        },
        required: [
          "product_index",
          "best_market",
          "target_customer",
          "price_position",
          "angles",
          "seasonality",
          "risk_flags",
        ],
      },
    },
  },
  required: ["playbooks"],
});

const PLAYBOOKS_BATCH = 2;

/**
 * One 1–2 product playbook batch; retries once on failure. `offset` is the
 * 0-based position of the first chunk product in the full list; the schema
 * constrains product_index to 0..chunk.length-1, so callers remap it back.
 */
async function writePlaybooksChunk(
  chunk: PlaybookInput[],
  offset: number,
  byo?: PipelineKey
): Promise<PlaybookBlock[]> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const out = await completeJSON<{ playbooks: PlaybookBlock[] }>({
        system: [
          "You write concise market playbooks for dropshippers with their own DTC/Shopify stores.",
          "Be concrete and specific — markets, customer niches, price positioning vs the comparable",
          "marketplace band, marketing angles that convert, and honest risk flags.",
          "seasonality is a short chip: 'Peak: Sep–Oct', 'Evergreen', etc.",
          "You always answer with strict JSON matching the schema — no commentary.",
        ].join(" "),
        user: [
          "Write one playbook per product below. product_index matches the 0-based order in this list.",
          "",
          JSON.stringify(
            chunk.map((p, i) => ({
              index: i,
              product: p.name,
              supplier: p.supplier,
              suggested_price_usd: p.price,
              net_profit_usd: p.net,
              margin_pct: p.margin,
              demand_change_90d: p.trendPct,
            }))
          ),
        ].join("\n"),
        schemaName: "productpulse_playbooks",
        schema: playbookSchema(chunk.length),
        // Two products × ~300 tokens of playbook copy — headroom so
        // strict-JSON mode never truncates mid-object.
        maxTokens: 4000,
        byo,
      });
      const blocks = (out.playbooks ?? []).filter(
        (b) => b && b.product_index >= 0 && b.product_index < chunk.length
      );
      if (blocks.length >= chunk.length) {
        return blocks
          .slice(0, chunk.length)
          .map((b) => ({ ...b, product_index: offset + b.product_index }));
      }
      lastError = new PipelineError(
        `OpenAI returned ${blocks.length} of ${chunk.length} playbooks (offset ${offset}) — retrying`
      );
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof PipelineError
    ? lastError
    : new PipelineError(`playbook batch (offset ${offset}) generation failed`);
}

/**
 * One playbook per product. Playbooks are generated in small 1–2 item
 * strict batches (the free-tier LLM router drops the large 10-item
 * strict schema reliably enough to matter); the combined list is
 * returned in the original product order.
 */
export async function writePlaybooks(
  products: PlaybookInput[],
  byo?: PipelineKey
): Promise<PlaybookBlock[]> {
  const all: PlaybookBlock[] = [];
  for (let start = 0; start < products.length; start += PLAYBOOKS_BATCH) {
    const chunk = products.slice(start, start + PLAYBOOKS_BATCH);
    const blocks = await writePlaybooksChunk(chunk, start, byo);
    for (const b of blocks) {
      if (!all.some((x) => x.product_index === b.product_index)) all.push(b);
    }
  }
  all.sort((a, b) => a.product_index - b.product_index);
  return all.length > 0 ? all : (await fallbackPlaybooks(products.length));
}

/**
 * One Gemini `generateContent` call (BYO keys only) with strict structured
 * outputs: `responseMimeType: application/json` plus a converted response
 * schema, mirroring the OpenAI/Anthropic constraints.
 */
async function completeGemini<T>(args: CompleteArgs): Promise<T> {
  if (!args.byo?.key) {
    throw new PipelineError(
      "No Gemini API key is available — set GEMINI_API_KEY or save a BYO Gemini key in Settings."
    );
  }
  const res = await fetch(
    `${GEMINI_BASE}/${getGeminiModel()}:generateContent?key=${encodeURIComponent(args.byo.key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: args.system }] },
        contents: [{ role: "user", parts: [{ text: args.user }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
          responseSchema: toGeminiSchema(args.schema),
        },
      }),
      signal: AbortSignal.timeout(60_000),
    }
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new PipelineError(
      res.status === 401
        ? "Your Gemini API key was rejected (401) — check it in your provider dashboard."
        : `Gemini ${res.status}: ${body.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p) => p.text ?? "")
    .join("");
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new PipelineError(`Gemini returned unparseable JSON: ${raw.slice(0, 200)}`);
  }
}

// Schema requires at least one block; this is a defensive path only.
function fallbackPlaybooks(count: number): Promise<PlaybookBlock[]> {
  return Promise.resolve(
    Array.from({ length: count }, (_, i) => ({
      product_index: i,
      best_market: "USA · own DTC store",
      target_customer: "Value-driven 18–34 online shoppers",
      price_position: "At or just under the comparable marketplace band",
      angles: [],
      seasonality: "Evergreen",
      risk_flags: [{ label: "No IP issues", tone: "positive" }],
    }))
  );
}
