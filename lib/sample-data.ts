import type { Product, SearchRun } from "./types";

/**
 * Typed sample data, transcribed 1:1 from the Stitch screens.
 * Replaced by Supabase-backed API responses in build steps 2–3.
 */

export const dailyPicks: Product[] = [
  {
    id: "magnetic-levitation-desk-lamp",
    name: "Magnetic Levitation Desk Lamp",
    image: "/images/home/product-1.jpg",
    supplier: "CJ Dropshipping",
    supplierUrl: "https://cjdropshipping.com/products/0",
    comparableUrl: "https://www.aliexpress.com/",
    estimates: {
      suggestedPrice: 29.99,
      netProfitPerUnit: 14.62,
      marginPct: 48,
    },
    opportunityScore: 82,
    competitionScore: 31,
    trend: {
      direction: "up",
      changePct: 64,
      sparkline: "M1 10 L10 8 L18 9 L27 4 L39 2",
      sparklineClass: "text-light-primary",
    },
    playbook: {
      bestMarket: "USA · own DTC store",
      targetCustomer: "18–34 creators & remote workers",
      pricePosition: "20% under the $34–38 market band",
      angles: [
        "ASMR unboxing on TikTok",
        "“Desk setup glow-up” before/after",
        "Gift-for-student angle in back-to-school season",
      ],
      seasonality: "Peak: Sep–Oct",
      riskFlags: [
        { label: "Fragile · Glass component", tone: "danger" },
        { label: "No IP issues", tone: "positive" },
      ],
    },
    rankLabel: "Today’s #1 Daily Pick",
  },
  {
    id: "cat-hair-remover-roller-pro",
    name: "Cat Hair Remover Roller Pro",
    image: "/images/home/product-2.jpg",
    supplier: "AliExpress",
    supplierUrl: "https://www.aliexpress.com/",
    comparableUrl: "https://www.aliexpress.com/",
    estimates: {
      suggestedPrice: 16.99,
      netProfitPerUnit: 8.1,
      marginPct: 47,
    },
    opportunityScore: 74,
    competitionScore: 58,
    trend: {
      direction: "up",
      changePct: 22,
      sparkline: "M1 9 L11 8 L20 6 L30 5 L39 3",
      sparklineClass: "text-jade-sage",
    },
    playbook: {
      bestMarket: "USA & UK · pet niche DTC",
      targetCustomer: "Multi-cat & indoor pet households",
      pricePosition: "Bundle 2-pack at $24.99 to lift AOV",
      angles: [],
      seasonality: "Peak: Mar–May",
      riskFlags: [{ label: "No IP issues", tone: "positive" }],
    },
  },
  {
    id: "foldable-laptop-stand-carbon",
    name: "Foldable Laptop Stand — Carbon",
    image: "/images/home/product-3.jpg",
    supplier: "CJ Dropshipping",
    supplierUrl: "https://cjdropshipping.com/products/0",
    comparableUrl: "https://www.aliexpress.com/",
    estimates: {
      suggestedPrice: 24.99,
      netProfitPerUnit: 11.3,
      marginPct: 45,
    },
    opportunityScore: 69,
    competitionScore: 44,
    trend: {
      direction: "flat",
      changePct: 12,
      sparkline: "M1 7 L10 6 L20 7 L30 5 L39 5",
      sparklineClass: "text-light-on-surface-variant",
    },
    playbook: {
      bestMarket: "North America & EU · remote work",
      targetCustomer: "Digital nomads & hybrid engineers",
      pricePosition: "Matches $24–28 travel-gear band",
      angles: [],
      seasonality: "Evergreen",
      riskFlags: [{ label: "No IP issues", tone: "positive" }],
    },
  },
];

export const searchRuns: SearchRun[] = [
  {
    id: "run-phone-cooler",
    query: "portable phone cooler",
    date: "Dec 19, 2026",
    topProduct: "Analyzing suppliers...",
    status: "in-progress",
    href: "/search?run=run-phone-cooler&q=portable+phone+cooler",
  },
  {
    id: "run-desk-setup",
    query: "aesthetic desk setup",
    date: "Dec 19, 2026",
    resultsCount: 10,
    topProduct: "Magnetic Levitation Desk Lamp",
    topProductImage: "/images/my-searches/product-1.jpg",
    topScore: 82,
    status: "completed",
    href: "/search?run=run-desk-setup&q=aesthetic+desk+setup",
  },
  {
    id: "run-pet-grooming",
    query: "pet grooming essentials",
    date: "Dec 18, 2026",
    resultsCount: 8,
    topProduct: "Cat Hair Remover Roller Pro",
    topProductImage: "/images/my-searches/product-2.jpg",
    topScore: 74,
    status: "completed",
    href: "/search?run=run-pet-grooming&q=pet+grooming+essentials",
  },
  {
    id: "run-travel-gear",
    query: "ergonomic travel accessories",
    date: "Dec 17, 2026",
    resultsCount: 12,
    topProduct: "Foldable Laptop Stand — Carbon",
    topProductImage: "/images/my-searches/product-3.jpg",
    topScore: 69,
    status: "completed",
    href: "/search?run=run-travel-gear&q=ergonomic+travel+accessories",
  },
  {
    id: "run-bedroom-lighting",
    query: "ambient bedroom lighting",
    date: "Dec 15, 2026",
    resultsCount: 9,
    topProduct: "Sunset Projection Lamp",
    topProductImage: "/images/my-searches/product-4.jpg",
    topScore: 55,
    status: "completed",
    href: "/search?run=run-bedroom-lighting&q=ambient+bedroom+lighting",
  },
];

/** Sign-in screen: Daily Picks thumbnail preview. */
export const signInPreviewProduct = dailyPicks[0];

/** Shared caption under the search box and on the in-progress screen. */
export const searchQuotaCaption = "3 free AI searches/day · add your own API key for 10/day";

export const inProgressSteps = [
  {
    title: "Finding comparable listings",
    detail: undefined,
  },
  {
    title: "Checking demand trends",
    detail: undefined,
  },
  {
    title: "Estimating supplier cost",
    detail: "Comparing landed unit quotes across CJ Dropshipping & AliExpress",
  },
  {
    title: "Scoring opportunity",
    detail: undefined,
  },
  {
    title: "Writing playbook",
    detail: undefined,
  },
];
