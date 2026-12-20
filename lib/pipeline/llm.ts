import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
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
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

/**
 * Convert a draft JSON schema (as used by the OpenAI strict mode) into the
 * Gemini structured-outputs `responseSchema` shape: `type` in uppercase,
 * `enum` → `allowedValues`, properties as a `{name, property}` list,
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
  if (schema.enum) g.allowedValues = schema.enum;
  if (Array.isArray(schema.required)) g.required = schema.required;
  if (schema.properties && typeof schema.properties === "object") {
    g.properties = Object.entries(schema.properties).map(([name, sub]) => ({
      name,
      property: toGeminiSchema(sub as JsonSchema),
    }));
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
  if (!openaiKey(byo)) {
    throw new PipelineError(
      byo
        ? "Your saved OpenAI key looks incomplete — re-save it in Settings."
        : "OPENAI_API_KEY is not set. Add it to your environment (see .env.example) and redeploy."
    );
  }
}

/** One OpenAI/Anthropic/Gemini call, response constrained to the given schema. */
async function completeJSON<T>(args: CompleteArgs): Promise<T> {
  if (args.byo?.provider === "anthropic") {
    return completeAnthropic<T>(args);
  }
  if (args.byo?.provider === "gemini") {
    return completeGemini<T>(args);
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
    signal: AbortSignal.timeout(30_000),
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
  supplier: string; // "CJ Dropshipping" | "AliExpress" — validated in the pipeline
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
  /** One of the local image paths passed into findProductsFor(). */
  image: string;
}

interface FindResponse {
  products: CandidateProduct[];
}

const SUPPLIERS = ["CJ Dropshipping", "AliExpress"];

const candidateProductSchema = (imageList: string[], min: number, max: number): JsonSchema => ({
  type: "object",
  additionalProperties: false,
  properties: {
    products: {
      type: "array",
      minItems: min,
      maxItems: max,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 2, maxLength: 80 },
          supplier: { type: "string", enum: SUPPLIERS },
          supplier_url: { type: "string", minLength: 8 },
          comparable_url: { type: "string", minLength: 8 },
          unit_cost: { type: "number", minimum: 0.01, maximum: 500 },
          shipping_per_unit: { type: "number", minimum: 0, maximum: 200 },
          suggested_price: { type: "number", minimum: 0.01, maximum: 2000 },
          demand: { type: "integer", minimum: 0, maximum: 100 },
          viral: { type: "integer", minimum: 0, maximum: 100 },
          competition: { type: "integer", minimum: 0, maximum: 100 },
          ship: { type: "integer", minimum: 0, maximum: 100 },
          trend_change_pct: { type: "integer", minimum: -100, maximum: 300 },
          image: { type: "string", enum: imageList },
        },
        required: [
          "name",
          "supplier",
          "supplier_url",
          "comparable_url",
          "unit_cost",
          "shipping_per_unit",
          "suggested_price",
          "demand",
          "viral",
          "competition",
          "ship",
          "trend_change_pct",
          "image",
        ],
      },
    },
  },
  required: ["products"],
});

export async function findProductsFor(
  query: string,
  imageList: string[],
  byo?: PipelineKey
): Promise<CandidateProduct[]> {
  const out = await completeJSON<FindResponse>({
    system: [
      "You are ProductPulse, a dropshipping product-research engine.",
      "You research products for dropshippers who run their own DTC/Shopify stores (NOT Amazon FBA).",
      "All numbers are realistic estimates for the US/EU market; keep prices in USD.",
      "For each product's `image`, pick exactly one path from the provided image list —",
      "choose the closest visual match to the product; if none fits, use the last one in the list.",
      "You always answer with strict JSON matching the schema — no commentary.",
    ].join(" "),
    user: [
      `Query: "${query}"`,
      "",
      "Find 3 distinct, specific products that match this query and that a DTC dropshipper could realistically sell.",
      "For each product:",
      `- supplier: which of ${SUPPLIERS.join(" / ")} commonly stocks it — vary the two across products when plausible.`,
      "- supplier_url: that supplier's public search/listing URL for the item.",
      "- comparable_url: a marketplace URL where comparable listings are sold (e.g. an AliExpress wholesale search).",
      "- unit_cost: realistic small-order wholesale price in USD.",
      "- shipping_per_unit: realistic ePacket/standard shipping to the US in USD.",
      "- suggested_price: the retail price you would recommend.",
      "- demand: 0–100 current demand strength. viral: 0–100 social/TikTok momentum.",
      "- competition: 0–100 where higher means MORE saturated (many low-quality sellers).",
      "- ship: 0–100 ship-friendliness (light, not fragile, no batteries/liquids).",
      "- trend_change_pct: estimated change in search interest over the trailing 90 days.",
      "",
      `Available image paths: ${imageList.join(", ")}`,
      "",
      "Return JSON only.",
    ].join("\n"),
    schemaName: "productpulse_candidates",
    schema: candidateProductSchema(imageList, 3, 3),
    byo,
  });

  const products = (out.products ?? []).filter((p) => p && p.name && p.name.trim());
  if (products.length === 0) throw new PipelineError("OpenAI returned no usable products");
  return products.slice(0, 3);
}

/**
 * Cron variant — the 10 "Today's Winning Products" picks. No user query:
 * the LLM curates the day's ten most promising DTC dropshipping products
 * across diverse niches. Runs on the app tier only (no BYO).
 */
export async function findDailyPicks(
  imageList: string[],
  byo?: PipelineKey
): Promise<CandidateProduct[]> {
  const out = await completeJSON<FindResponse>({
    system: [
      "You are ProductPulse, a dropshipping product-research engine.",
      "You research products for dropshippers who run their own DTC/Shopify stores (NOT Amazon FBA).",
      "All numbers are realistic estimates for the US/EU market; keep prices in USD.",
      "For each product's `image`, pick exactly one path from the provided image list —",
      "choose the closest visual match to the product; if none fits, use the last one in the list.",
      "You always answer with strict JSON matching the schema — no commentary.",
    ].join(" "),
    user: [
      "Pick 10 distinct products that are strong, realistic daily picks for a DTC dropshipper right now.",
      "Span at least 5 different niches; avoid two products from the same product family.",
      "Favor products a small Shopify store could realistically win on price, shipping, or angle.",
      "For each product:",
      `- supplier: which of ${SUPPLIERS.join(" / ")} commonly stocks it — vary the two across products when plausible.`,
      "- supplier_url: that supplier's public search/listing URL for the item.",
      "- comparable_url: a marketplace URL where comparable listings are sold (e.g. an AliExpress wholesale search).",
      "- unit_cost: realistic small-order wholesale price in USD.",
      "- shipping_per_unit: realistic ePacket/standard shipping to the US in USD.",
      "- suggested_price: the retail price you would recommend.",
      "- demand: 0–100 current demand strength. viral: 0–100 social/TikTok momentum.",
      "- competition: 0–100 where higher means MORE saturated (many low-quality sellers).",
      "- ship: 0–100 ship-friendliness (light, not fragile, no batteries/liquids).",
      "- trend_change_pct: estimated change in search interest over the trailing 90 days.",
      "",
      `Available image paths: ${imageList.join(", ")}`,
      "",
      "Return JSON only.",
    ].join("\n"),
    schemaName: "productpulse_daily_picks",
    schema: candidateProductSchema(imageList, 10, 10),
    byo,
  });

  const products = (out.products ?? []).filter((p) => p && p.name && p.name.trim());
  if (products.length < 10) {
    throw new PipelineError(
      `OpenAI returned ${products.length} of 10 daily picks — retry the cron`
    );
  }
  return products.slice(0, 10);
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

export async function writePlaybooks(
  products: PlaybookInput[],
  byo?: PipelineKey
): Promise<PlaybookBlock[]> {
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
        products.map((p, i) => ({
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
    schema: playbookSchema(products.length),
    maxTokens: 2000,
    byo,
  });

  const blocks = out.playbooks ?? [];
  return blocks.length > 0 ? blocks : (await fallbackPlaybooks(products.length));
}

/**
 * One Gemini `generateContent` call (BYO keys only) with strict structured
 * outputs: `responseMimeType: application/json` plus a converted response
 * schema, mirroring the OpenAI/Anthropic constraints.
 */
async function completeGemini<T>(args: CompleteArgs): Promise<T> {
  if (!args.byo?.key) {
    throw new PipelineError("No Gemini API key is available — re-save your key in Settings.");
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
