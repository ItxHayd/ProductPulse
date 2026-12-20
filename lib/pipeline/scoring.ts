/**
 * Deterministic scoring — the numbers the card shows are computed here,
 * not by the LLM, so they always obey the ProductPulse formulas:
 *
 *  - suggested price is clamped into the 2.5–3.5× sourcing-cost band
 *  - net profit = price − (unit cost + per-unit shipping + ~3% fees)
 *  - opportunity = 30·margin + 25·demand + 20·(100−competition)
 *               + 15·viral + 10·ship-friendliness, all sub-scores 0–100
 */
import type { Playbook, RiskFlagTone, Trend, TrendDirection } from "@/lib/types";

export const PRICE_BAND = { min: 2.5, max: 3.5 } as const;

/** ~3% payment/transaction fees on the suggested selling price. */
export const FEE_RATE = 0.03;

export const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

export const round2 = (v: number) => Math.round(v * 100) / 100;

/** The LLM proposes a price; we clamp it into the 2.5–3.5× cost band. */
export function suggestedPriceFor(unitCost: number, proposed: number): number {
  const lo = unitCost * PRICE_BAND.min;
  const hi = unitCost * PRICE_BAND.max;
  const p = clamp(proposed, lo, hi);
  const whole = Math.round(p);
  // keep the familiar .99 retail ending when the price is at least $1
  return whole > 1 ? Math.max(0.99, whole - 0.01) : round2(p);
}

export function netProfitFor(suggestedPrice: number, unitCost: number, shippingPerUnit: number): number {
  const fees = suggestedPrice * FEE_RATE;
  return round2(Math.max(0, suggestedPrice - unitCost - shippingPerUnit - fees));
}

export function marginPctFor(suggestedPrice: number, netProfit: number): number {
  if (suggestedPrice <= 0) return 0;
  return Math.round(clamp((netProfit / suggestedPrice) * 100, 0, 100));
}

export interface SubScores {
  /** 0–100, LLM estimates */
  demand: number;
  viral: number;
  /** 0–100 — higher = MORE saturated */
  competition: number;
  /** 0–100 — higher = easier to ship (light, not fragile, no batteries/liquids) */
  ship: number;
}

/** 0–100, higher = better opportunity. Weights: margin 30 · demand 25 · low-competition 20 · viral 15 · ship 10. */
export function opportunityFor(marginPct: number, s: SubScores): number {
  const raw =
    0.3 * marginPct +
    0.25 * clamp(s.demand, 0, 100) +
    0.2 * (100 - clamp(s.competition, 0, 100)) +
    0.15 * clamp(s.viral, 0, 100) +
    0.1 * clamp(s.ship, 0, 100);
  return Math.round(clamp(raw, 0, 100));
}

const TONE_TO_CLASS: Record<TrendDirection, string> = {
  up: "text-light-primary",
  down: "text-light-error",
  flat: "text-light-on-surface-variant",
};

export function sparklineClassFor(direction: TrendDirection): string {
  return TONE_TO_CLASS[direction] ?? TONE_TO_CLASS.flat;
}

/** Deterministic 40×12 sparkline path (same viewBox as the sample data). */
export function sparklinePath(direction: TrendDirection, changePct: number): string {
  if (direction === "flat") return "M1 7 L10 6 L18 7 L27 5 L39 5";
  const t = Math.min(100, Math.abs(changePct)) / 100;
  const amp = Math.round(2 + 6 * t); // steeper line for bigger swings
  const xs = [1, 10, 18, 27, 39];
  const start = direction === "up" ? 11 : 1;
  const fractions = [0.05, 0.35, 0.6, 0.8, 1];
  return xs
    .map((x, i) => {
      const y = Math.round(clamp(start + (direction === "up" ? -1 : 1) * amp * fractions[i], 1, 11));
      return `${i === 0 ? "M" : "L"}${x} ${y}`;
    })
    .join(" ");
}

export function trendFor(changePct: number): Trend {
  const direction: TrendDirection = changePct >= 5 ? "up" : changePct <= -5 ? "down" : "flat";
  return {
    direction,
    changePct: Math.round(clamp(changePct, -100, 300)),
    sparkline: sparklinePath(direction, changePct),
    sparklineClass: sparklineClassFor(direction),
  };
}

/** Fallback when a playbook row is missing (e.g. partial write). */
export const EMPTY_PLAYBOOK: Playbook = {
  bestMarket: "—",
  targetCustomer: "—",
  pricePosition: "—",
  angles: [],
  seasonality: "—",
  riskFlags: [],
};

export function safeTone(tone: string): RiskFlagTone {
  return tone === "positive" || tone === "danger" ? tone : "neutral";
}
