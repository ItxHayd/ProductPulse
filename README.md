# ProductPulse

AI product research for DTC and Shopify dropshippers. Ask "portable phone cooler" and ProductPulse live-scrapes real supplier listings from **AliExpress** and **GeekBuying**, an LLM scores each listing by index — never fabricates products, images, URLs, or prices — and returns a ranked shortlist with an **Opportunity** score (0–100), a **Competition** score (0–100, higher = more saturated), estimated **net profit** (suggested price − supplier cost − shipping − ~3% fees, marked "estimate"), and a short playbook per product.

## How a search works

A search is an async 5-step job with a live progress stepper:

1. Finding comparable listings — parallel scrape of AliExpress + GeekBuying, deduped by normalized name (AliExpress wins ties)
2. Checking demand trends
3. Estimating supplier cost
4. Scoring opportunity — LLM scores listings by index against the scraped data
5. Writing playbook

Jobs run server-side; the client polls `GET /api/search/[runId]` every ~2s. Results are cached for 24h and kept in **My Searches** (max 3, re-openable).

## Tiers

| Tier | Access |
| --- | --- |
| Free | 3 searches/day per account |
| BYO key | 10/day — save an OpenAI, Anthropic, or Gemini key in Settings; the app calls your key directly (AES-256-GCM encrypted at rest) |
| Daily Picks | 10/day on the house via a 00:00 UTC cron (`/api/cron/daily-picks`) |

No paid tier at launch.

## Stack

Next.js 15 (App Router, TypeScript), React 19, Supabase (Postgres + Auth), Tailwind CSS 3, Material Symbols.

## Getting started

```bash
# 1. Install
npm install

# 2. Supabase — create a project, then apply every migration in order:
#    supabase/migrations/0001_init.sql → … → 0006_search_results_supplier_geekbuying.sql
#    (or via Supabase MCP / SQL editor)
#    Note: 0005 adds the missing `delete` grant on search_runs for the
#    "keep only the 3 most recent runs" prune in POST /api/search.

# 3. Environment
cp .env.example .env.local
#    fill in NEXT_PUBLIC_SUPABASE_URL + anon key,
#    OPENAI_API_KEY (or a freellmapi proxy key with OPENAI_BASE_URL),
#    BYO_KEY_ENCRYPTION_KEY, SUPABASE_SERVICE_ROLE_KEY

# 4. Run
npm run dev      # http://localhost:3000
npm run build && npm start
```

### Local LLM proxy

Point the OpenAI provider at a unified free-tier proxy instead of a real OpenAI key:

```env
OPENAI_API_KEY=freellmapi-xxxx
OPENAI_BASE_URL=http://127.0.0.1:31415/v1
OPENAI_MODEL=auto
```

## Environment variables

Server-only unless marked public:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public. Supabase project + anon/publishable key |
| `NEXT_PUBLIC_SITE_URL` | Public. Production domain, used in email-confirmation redirects |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_BASE_URL` | App-tier LLM fallback (free tier + cron) when no `GEMINI_API_KEY` is set |
| `GEMINI_API_KEY` | App-level Gemini key: when set, the whole app tier runs on Gemini's free quota instead of OpenAI — the key to use on Vercel |
| `ANTHROPIC_MODEL` | Model used when a user saves a BYO Anthropic key |
| `GEMINI_MODEL` | Model used when a user saves a BYO Gemini key |
| `BYO_KEY_ENCRYPTION_KEY` | 32+ char secret; master key = SHA-256 of this. Encrypts user BYO keys (AES-256-GCM) |
| `SUPABASE_SERVICE_ROLE_KEY` | Used by the Daily Picks cron to write `public.daily_picks` |
| `CRON_SECRET` | Vercel Cron bearer token for `/api/cron/daily-picks` |

## Project layout

```
app/
  page.tsx            # hero + search + daily picks
  search/[runId]      # async job progress + results
  my-searches/        # history (max 3, re-openable)
  settings/           # BYO key management
  sign-in/            # Supabase email/password
  api/search/         # POST starts a job, GET [runId] polls
  api/byo-key/        # save/delete the user's encrypted key
  api/cron/daily-picks/
components/           # app shell, search form, rotating hero phrase, cards
lib/
  pipeline/           # aliexpress + geekbuying scrapers, LLM, scoring, job runner, key crypto
  data/               # daily picks, my-searches queries
  supabase/           # server/client/service clients
supabase/migrations/  # 0001–0006
```

## Deploying (Vercel)

`vercel.json` wires the cron: `/api/cron/daily-picks` at `0 0 * * *` (00:00 UTC, so the new day's picks are live at midnight), API functions capped at 90s. Before launch:

1. Set `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel project env.
2. Add your production sign-in URL (e.g. `https://productpulse.vercel.app/sign-in`) to **Supabase → Authentication → URL Configuration**.
3. Apply `supabase/migrations/0006_daily_picks_service_role_grant.sql` in the Supabase SQL editor (one-time: grants `service_role` write access to `daily_picks` — without it the cron upsert fails with "permission denied").
