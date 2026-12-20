"use client";

import { useId, useState } from "react";
import type { Product } from "@/lib/types";

/** Badge tone by score (matches the three card variants in the Stitch design). */
function opportunityTone(score: number) {
  if (score >= 80)
    return {
      badge: "bg-light-primary/10 border-light-primary/30 text-light-primary",
      icon: "verified",
      iconClass: "",
    };
  if (score >= 65)
    return {
      badge: "bg-light-surface-container-high text-light-on-surface",
      icon: "analytics",
      iconClass: "text-light-primary",
    };
  return {
    badge: "bg-light-secondary-container text-light-on-secondary-container",
    icon: "verified",
    iconClass: "",
  };
}

function competitionTone(score: number) {
  if (score >= 55)
    return "bg-light-surface-container-high text-light-on-surface";
  return "bg-light-secondary-container text-light-on-secondary-container";
}

const riskToneClass: Record<string, string> = {
  neutral: "bg-light-surface-container-high text-light-on-surface",
  positive: "bg-light-secondary-container text-light-on-secondary-container",
  danger: "bg-light-error-container text-light-on-error-container",
};

const trendArrow: Record<string, string> = { up: "↗", flat: "→", down: "↘" };

function PlaybookPanel({ product, panelId }: { product: Product; panelId: string }) {
  const p = product.playbook;
  return (
    <div id={panelId} className="flex flex-col gap-gutter-md">
      <div className="grid grid-cols-1 gap-gutter-md p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-body text-body-md text-light-on-surface">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Best market:
            </span>{" "}
            {p.bestMarket}
          </p>
          <p className="font-body text-body-md text-light-on-surface">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Target customer:
            </span>{" "}
            {p.targetCustomer}
          </p>
          <p className="font-body text-body-md text-light-on-surface text-balance">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Price position:
            </span>{" "}
            {p.pricePosition}
          </p>
        </div>

        {(p.angles.length > 0 || p.riskFlags.length > 0) && (
          <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant">
            {p.angles.length > 0 && (
              <>
                <p className="font-label text-label-md text-light-on-surface">
                  {p.angles.length} angles that convert:
                </p>
                <ol className="list-decimal list-inside flex flex-col gap-gutter-xs font-body text-body-md text-light-on-surface-variant">
                  {p.angles.map((angle) => (
                    <li key={angle}>{angle}</li>
                  ))}
                </ol>
              </>
            )}
            <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
              <span className="rounded-full bg-light-surface-container-high px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface">
                {p.seasonality}
              </span>
              {p.riskFlags.map((flag) => (
                <span
                  key={flag.label}
                  className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${
                    riskToneClass[flag.tone]
                  }`}
                >
                  {flag.label}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
        <a
          href={product.supplierUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change hover:bg-jade-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          View supplier listing
        </a>
        <a
          href={product.comparableUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
        >
          View comparable listings
        </a>
      </footer>
    </div>
  );
}

export function ProductCard({ product, defaultOpen = false }: { product: Product; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const rawId = useId();
  const panelId = `playbook-${rawId}`;

  const est = product.estimates;
  const opp = opportunityTone(product.opportunityScore);

  return (
    <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden shadow-sm flex flex-col">
      <div className="aspect-square w-full bg-light-surface-container-low overflow-hidden border-b border-light-outline-variant relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.image}
          alt={product.name}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        {product.rankLabel && (
          <span className="absolute top-3 left-3 rounded-full bg-gradient-to-br from-light-primary/20 to-light-primary/5 backdrop-blur-md border border-light-primary/40 px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface shadow-lg animate-pulse">
            {product.rankLabel}
          </span>
        )}
      </div>

      <div className="p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex items-start justify-between gap-gutter-sm">
          <h3 className="font-title text-title-lg text-light-on-surface text-balance">
            {product.name}
          </h3>
          <span className="shrink-0 rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
            {product.supplier}
          </span>
        </header>

        {/* Key numbers row */}
        <div className="grid grid-cols-3 gap-gutter-sm p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Suggested price
            </span>
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              ${est.suggestedPrice.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-xs flex-wrap">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Net profit
              </span>
              <span className="rounded-sm bg-light-secondary-container text-light-on-secondary-container px-gutter-xs font-label text-label-sm">
                estimate
              </span>
            </div>
            <span className="font-mono text-mono-md text-light-primary tabular-nums">
              ${est.netProfitPerUnit.toFixed(2)}/unit
            </span>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Margin</span>
            <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
              {est.marginPct}%
            </span>
          </div>
        </div>

        {/* Score badges */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span
            className={`inline-flex items-center gap-gutter-xs rounded-full border px-gutter-sm py-gutter-xs font-label text-label-md tabular-nums ${opp.badge}`}
          >
            <span className={`material-symbols-outlined text-label-lg ${opp.iconClass}`} aria-hidden="true">
              {opp.icon}
            </span>
            Opportunity {product.opportunityScore}/100
          </span>
          <span
            className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-label text-label-md tabular-nums ${competitionTone(
              product.competitionScore
            )}`}
          >
            Competition {product.competitionScore}/100
          </span>
        </div>

        {/* Trend chip + Explore */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="inline-flex items-center gap-gutter-xs rounded-full bg-light-surface-container-low border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface tabular-nums">
            {trendArrow[product.trend.direction]} Demand{" "}
            {product.trend.changePct > 0 ? `+${product.trend.changePct}` : product.trend.changePct}% / 90d
            <svg
              className={`w-10 h-3 ${product.trend.sparklineClass}`}
              viewBox="0 0 40 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d={product.trend.sparkline}
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <a
            href={product.supplierUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary hover:text-jade-forest transition-colors duration-state-change"
          >
            Explore
            <span
              className="material-symbols-outlined text-label-lg"
              aria-hidden="true"
            >
              open_in_new
            </span>
          </a>
        </div>

        {/* Expandable Market Playbook */}
        <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-md">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className="w-full flex items-center justify-between text-left font-label text-label-lg text-light-on-surface hover:text-light-primary transition-colors duration-state-change"
          >
            Market Playbook
            <span
              className={`material-symbols-outlined text-title-md transition-transform duration-state-change ${
                open ? "rotate-0" : "rotate-[-90deg]"
              }`}
              aria-hidden="true"
              title="View market playbook"
            >
              expand_less
            </span>
          </button>
          {open && <PlaybookPanel product={product} panelId={panelId} />}
        </div>
      </div>
    </article>
  );
}
