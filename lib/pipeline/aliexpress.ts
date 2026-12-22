/**
 * Live supplier data — scrapes real product listings from AliExpress's public
 * search pages. The pipeline (findProductsFor in llm.ts) uses these as its
 * product source: real names, images, prices and URLs, never LLM-invented
 * ones. The LLM only scores/enriches listings that were actually found.
 *
 * How it works: AliExpress search pages (/w/wholesale-*.html) embed the
 * product cards as JSON in the HTML (itemType "productV3"). We fetch the page
 * server-side with a browser-like UA and a USD/US locale cookie, then extract
 * each card object with a string-aware brace matcher (the page has no stable
 * single JSON blob we can parse outright).
 *
 * scrapeAliExpress() never throws — any network/anti-bot failure just yields
 * an empty list; the caller decides what that means.
 */

export type SupplierBrand = "AliExpress" | "GeekBuying";

export interface ScrapedListing {
  /** Which live brand this listing was pulled from. */
  supplier: SupplierBrand;
  productId: string;
  /** Cleaned product title from the listing. */
  name: string;
  /** Absolute https:// URL on the AliExpress CDN. */
  image: string;
  /** Current sale price in USD (locale forced via cookie). */
  priceUsd: number;
  /** Parsed "sold" count ("5K+" → 5000, "374" → 374). */
  sold: number;
  rating: number | null;
  /** Direct item-page URL. */
  url: string;
  /** The wholesale search page this listing came from. */
  searchUrl: string;
}

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

/** Forces USD prices + US marketplace so minPrice is comparable. */
const LOCALE_COOKIE = "aep_usuc_f=site=glo&currency=USD&region=US&b_locale=en_US";

/** Search-page URL for a query (the /w/ wholesale search endpoint). */
export function aliexpressSearchUrl(query: string): string {
  const slug = query
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `https://www.aliexpress.com/w/wholesale-${slug || "new-arrivals"}.html`;
}

/** Parse "374", "5K+", "1,200 sold" → number. */
function parseSoldCount(raws: Array<string | undefined | null>): number {
  for (const r of raws) {
    if (!r) continue;
    const s = String(r).replace(/[^0-9KMkm]/g, "");
    const m = s.match(/(\d+(?:\.\d+)?)([KkMm]?)/);
    if (!m) continue;
    const n = parseFloat(m[1]);
    if (Number.isNaN(n)) continue;
    const suffix = m[2].toUpperCase();
    const mult = suffix === "K" ? 1000 : suffix === "M" ? 1_000_000 : 1;
    return Math.round(n * mult);
  }
  return 0;
}

function absUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  return null;
}

function titleOf(card: Record<string, unknown>): string | null {
  const t = card.title as { seoTitle?: string; displayTitle?: string } | undefined;
  const name = (t?.seoTitle ?? t?.displayTitle ?? "").trim();
  return name.length >= 8 ? name : null;
}

/** Map one raw productV3 card to a ScrapedListing (null if unusable). */
function toListing(
  card: Record<string, unknown>,
  searchUrl: string
): ScrapedListing | null {
  const name = titleOf(card);
  const image = absUrl(
    (card.image as { imgUrl?: string } | undefined)?.imgUrl ?? undefined
  );
  const sale = (card.prices as { salePrice?: { minPrice?: number; currencyCode?: string } } | undefined)
    ?.salePrice;
  const price = sale?.minPrice;
  if (!name || !image || typeof price !== "number" || price <= 0) return null;
  // Prices are locale-forced to USD by the cookie; skip any card that came
  // back in another currency rather than guessing a conversion.
  if (sale?.currencyCode && sale.currencyCode !== "USD") return null;
  if (price > 500) return null; // not a realistic small-order cost
  const id = String(
    (card.redirectedId as string | undefined) ?? (card.productId as string)
  );
  const rating = (card.evaluation as { starRating?: number } | undefined)?.starRating;
  const trade = card.trade as
    | { realTradeCount?: string; tradeDesc?: string }
    | undefined;
  return {
    supplier: "AliExpress",
    productId: id,
    name: name.slice(0, 120),
    image,
    priceUsd: price,
    sold: parseSoldCount([trade?.realTradeCount, trade?.tradeDesc]),
    rating: typeof rating === "number" ? rating : null,
    url: `https://www.aliexpress.com/item/${id}.html`,
    searchUrl,
  };
}

/** Extract the embedded productV3 card objects from the page HTML. */
function extractProductCards(html: string): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const marker = /"productId":"(\d{6,})"/g;
  let mm: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((mm = marker.exec(html)) !== null) {
    const pid = mm[1];
    if (seen.has(pid)) continue;
    // Walk back to the opening brace of this card's object…
    let i = mm.index - 1;
    while (i > 0 && html[i] !== "{") i--;
    // …and brace-match forward (string/escape aware) to find its end.
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = -1;
    for (let j = i; j < html.length; j++) {
      const c = html[j];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
      } else if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}") {
        depth--;
        if (depth === 0) {
          end = j + 1;
          break;
        }
      }
    }
    if (end < 0) continue;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(html.slice(i, end)) as Record<string, unknown>;
    } catch {
      continue;
    }
    if (obj.itemType !== "productV3" || !obj.productId) continue;
    seen.add(pid);
    out.push(obj);
  }
  return out;
}

/**
 * Scrape live listings for a query. Returns up to `limit` usable listings,
 * best-movers first (sorted by sold count), or [] on any failure.
 */
export async function scrapeAliExpress(query: string, limit = 3): Promise<ScrapedListing[]> {
  const searchUrl = aliexpressSearchUrl(query);
  let html: string;
  try {
    const res = await fetch(searchUrl, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://www.aliexpress.com/",
        Cookie: LOCALE_COOKIE,
      },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  }

  const listings = extractProductCards(html)
    .map((card) => toListing(card, searchUrl))
    .filter((l): l is ScrapedListing => l !== null);

  listings.sort((a, b) => b.sold - a.sold);
  return listings.slice(0, limit);
}
