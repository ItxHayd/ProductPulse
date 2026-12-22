/**
 * Live supplier data — scrapes real product listings from GeekBuying's
 * public search pages, the second supplier brand in the pipeline (first is
 * aliexpress.ts). The LLM layer (findProductsFor in llm.ts) merges both:
 * real names, images, prices and URLs, never LLM-invented ones.
 *
 * How it works: GeekBuying search pages (/search/{slug}) are server-rendered
 * — each result is an <li class="searchResultItem"> card whose product
 * anchor carries data-id / title / curPrice / currencyCode attributes and
 * the CDN image. We fetch the page server-side with a browser-like UA and
 * extract one listing per card.
 *
 * Two differences from AliExpress worth remembering:
 *  · No sold counts or ratings on the search page, so sold=0 / rating=null;
 *    in llm.ts's dedupe the AliExpress listing of the same product wins.
 *  · The catalogue is electronics-heavy — many general queries return 0–5
 *    items. That's fine: this is a best-effort source and an empty result
 *    never fails the run as long as AliExpress returned listings.
 *
 * scrapeGeekBuying() never throws — any network failure just yields an
 * empty list; the caller decides what that means.
 */
import type { ScrapedListing } from "./aliexpress";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

/** Search-page URL for a query (the /search/ endpoint). */
export function geekBuyingSearchUrl(query: string): string {
  const slug = query
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `https://www.geekbuying.com/search/${slug || "all"}`;
}

function absUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  return null;
}

/** Decode HTML entities found in attribute values (&amp; last so a
 * double-escaped &amp;lt; stays the literal text "&lt;"). */
function decodeEntities(s: string): string {
  const safeCodePoint = (cp: number): string => {
    try {
      return String.fromCodePoint(cp);
    } catch {
      return "";
    }
  };
  return s
    .replace(/&#x([0-9a-fA-F]+);/gi, (_m, h) => safeCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d) => safeCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

/** Map one searchResultItem card to a ScrapedListing (null if unusable). */
function toListing(chunk: string, searchUrl: string): ScrapedListing | null {
  // The card's product anchor (the <a> around the CDN image) carries every
  // attribute we need: data-id, the full title in `title`, curPrice and
  // currencyCode. The visible <a class="pro_title"> body has <em> query-
  // highlight tags, so the title attribute is the clean source.
  const id = chunk.match(/data-id="(\d+)"/)?.[1];
  const rawTitle = chunk.match(/title="([^"]+)"/)?.[1];
  const priceRaw =
    chunk.match(/curPrice="(\d+(?:\.\d+)?)"/)?.[1] ??
    chunk.match(/data-price="(\d+(?:\.\d+)?)"/)?.[1];
  const currency = chunk.match(/currencyCode="([A-Z]{3})"/)?.[1];
  const href = chunk.match(/href="((?:https?:)?\/\/[^"]*\/item\/[^"]*)"/)?.[1];
  const img = chunk.match(/<img [^>]*src=['"]([^'"]+)['"]/)?.[1];
  if (!id || !rawTitle || !priceRaw || !href) return null;

  const price = Number.parseFloat(priceRaw);
  if (Number.isNaN(price) || price <= 0) return null;
  // Only trust USD cards; the site has no per-request currency cookie we
  // can force, so anything else is skipped rather than converted by guess.
  if (currency !== "USD") return null;
  if (price > 500) return null; // not a realistic small-order cost

  const name = decodeEntities(rawTitle)
    .replace(/<\/?em>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (name.length < 8) return null;

  const image = absUrl(img);
  if (!image) return null;

  return {
    supplier: "GeekBuying",
    productId: id,
    name: name.slice(0, 120),
    image,
    priceUsd: price,
    sold: 0, // search pages expose no sales volume
    rating: null,
    url: href.startsWith("http") ? href : `https://www.geekbuying.com${href}`,
    searchUrl,
  };
}

/**
 * Scrape live listings for a query. Returns up to `limit` usable listings
 * in the site's own relevance order, or [] on any failure (including the
 * common case of a query with too few matching products).
 */
export async function scrapeGeekBuying(query: string, limit = 3): Promise<ScrapedListing[]> {
  const searchUrl = geekBuyingSearchUrl(query);
  let html: string;
  try {
    const res = await fetch(searchUrl, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://www.geekbuying.com/",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return [];
    html = await res.text();
  } catch {
    return [];
  }

  const chunks = html.split('<li class="searchResultItem">').slice(1);
  const listings: ScrapedListing[] = [];
  const seen = new Set<string>();
  for (const c of chunks) {
    const l = toListing(c, searchUrl);
    if (!l || seen.has(l.productId)) continue;
    seen.add(l.productId);
    listings.push(l);
    if (listings.length >= limit) break;
  }
  return listings;
}
