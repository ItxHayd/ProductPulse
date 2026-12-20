/**
 * ProductPulse domain types.
 * Sample data in lib/sample-data.ts is shaped exactly like the API
 * responses the agent pipeline (build step 3) will return, so the UI
 * swaps from static props to live fetches without component changes.
 */

/** Where a supplier listing was pulled from. v1: two manual sources. */
export type SupplierSource = "CJ Dropshipping" | "AliExpress";

/** Trend direction over the trailing 90 days. */
export type TrendDirection = "up" | "flat" | "down";

/**
 * The numbers a card shows at a glance. All money values are estimates
 * (supplier cost + per-unit shipping + ~3% payment fees), hence the
 * "estimate" badges in the UI.
 */
export interface ProductEstimates {
  /** Suggested selling price (2.5–3.5× sourcing cost, band-checked). */
  suggestedPrice: number;
  /** Net profit per unit = suggestedPrice − (cost + shipping + fees). */
  netProfitPerUnit: number;
  /** Net profit / suggested price, 0–100. */
  marginPct: number;
}

export interface Trend {
  direction: TrendDirection;
  /** Change in 90-day search interest, e.g. +64 → "↗ Demand +64% / 90d". */
  changePct: number;
  /** Sparkline path points, normalized to a 40×12 viewBox. */
  sparkline: string;
  /** Sparkline color token (Tailwind text-*). */
  sparklineClass: string;
}

export type RiskFlagTone = "neutral" | "positive" | "danger";

export interface RiskFlag {
  label: string;
  tone: RiskFlagTone;
}

/** Market Playbook — generated on demand, cached in Supabase (step 3+). */
export interface Playbook {
  /** e.g. "USA · own DTC store" */
  bestMarket: string;
  /** e.g. "18–34 creators & remote workers" */
  targetCustomer: string;
  /** Price position vs the comparable marketplace band. */
  pricePosition: string;
  /** Up to 3 marketing angles that convert. */
  angles: string[];
  /** Seasonality chip, e.g. "Peak: Sep–Oct" or "Evergreen". */
  seasonality: string;
  riskFlags: RiskFlag[];
}

export interface Product {
  id: string;
  name: string;
  image: string;
  supplier: SupplierSource;
  /** External supplier listing URL ("View supplier listing"). */
  supplierUrl: string;
  /** External comparable-marketplace URL ("View comparable listings"). */
  comparableUrl: string;
  estimates: ProductEstimates;
  /** 0–100, higher = better opportunity. */
  opportunityScore: number;
  /** 0–100, higher = more saturated. */
  competitionScore: number;
  trend: Trend;
  playbook: Playbook;
  /** Daily-picks ranking label, e.g. "Today's #1 Daily Pick". */
  rankLabel?: string;
}

export type SearchStatus = "in-progress" | "completed" | "failed";

/** A row in "My Searches". */
export interface SearchRun {
  id: string;
  query: string;
  /** ISO date string. */
  date: string;
  /** Completed results count; undefined while in progress. */
  resultsCount?: number;
  /** Top product name; "Analyzing suppliers..." while in progress. */
  topProduct?: string;
  topProductImage?: string;
  /** Top opportunity score, /100. */
  topScore?: number;
  status: SearchStatus;
  /** Route to open the run: in-progress → /search?q=…, completed → results. */
  href: string;
}
