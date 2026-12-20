-- ProductPulse — initial schema
-- Run via Supabase MCP execute_sql (or psql). Idempotent-ish: use DROP IF EXISTS only in dev.

-- ============================================================
-- 1. search_runs — one row per AI research job
-- ============================================================
create table if not exists public.search_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  query text not null,
  status text not null default 'in-progress'
    check (status in ('in-progress', 'completed', 'failed')),
  results_count int check (results_count is null or results_count >= 0),
  top_product text,
  top_product_image text,
  top_score int check (top_score is null or (top_score >= 0 and top_score <= 100)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists search_runs_user_created_idx
  on public.search_runs (user_id, created_at desc);

-- ============================================================
-- 2. search_results — products returned by a run
--    (columns mirror lib/types.ts Product; pipeline writes via
--     service role, users read via RLS)
-- ============================================================
create table if not exists public.search_results (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.search_runs (id) on delete cascade,
  position int not null check (position > 0),
  name text not null,
  image_url text not null default '',
  supplier text not null check (supplier in ('CJ Dropshipping', 'AliExpress')),
  supplier_url text not null default '',
  comparable_url text not null default '',
  suggested_price numeric(10, 2) not null check (suggested_price >= 0),
  net_profit_per_unit numeric(10, 2) not null,
  margin_pct numeric(5, 2) not null check (margin_pct >= 0 and margin_pct <= 100),
  opportunity_score int not null check (opportunity_score between 0 and 100),
  competition_score int not null check (competition_score between 0 and 100),
  -- { direction, changePct, sparkline } — TrendDirection + numbers;
  -- sparkline class is presentation-only, rendered client-side
  trend jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (run_id, position)
);

create index if not exists search_results_run_pos_idx
  on public.search_results (run_id, position);

-- ============================================================
-- 3. playbooks — Market Playbook, generated on first open and cached
-- ============================================================
create table if not exists public.playbooks (
  result_id uuid primary key references public.search_results (id) on delete cascade,
  content jsonb not null, -- Playbook shape: bestMarket, targetCustomer, pricePosition, angles[], seasonality, riskFlags[]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 4. app_settings — tier, encrypted BYO key, daily quota counters
-- ============================================================
create table if not exists public.app_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'byo')),
  byo_provider text check (byo_provider in ('openai', 'anthropic', 'gemini')),
  -- AES-256-GCM ciphertext, base64(iv|tag|ciphertext), written ONLY by
  -- the save-byo-key Edge Function (service role). Never plaintext.
  byo_key_encrypted text,
  daily_limit int not null default 3 check (daily_limit > 0),
  searches_today int not null default 0 check (searches_today >= 0),
  last_search_day date,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 5. daily_picks — public content from the 06:00 UTC cron
--    (anonymous users get 10/day; rows written by the Edge Function)
-- ============================================================
create table if not exists public.daily_picks (
  id uuid primary key default gen_random_uuid(),
  pick_date date not null default current_date,
  position int not null check (position between 1 and 10),
  -- full Product shape for the card, so the home page needs no joins
  product jsonb not null,
  created_at timestamptz not null default now(),
  unique (pick_date, position)
);

create index if not exists daily_picks_date_idx
  on public.daily_picks (pick_date desc, position);

-- ============================================================
-- updated_at maintenance (SECURITY INVOKER — trigger functions run
-- as the trigger owner, keep them plain)
-- ============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists search_runs_set_updated_at on public.search_runs;
create trigger search_runs_set_updated_at
  before update on public.search_runs
  for each row execute function public.set_updated_at();

drop trigger if exists playbooks_set_updated_at on public.playbooks;
create trigger playbooks_set_updated_at
  before update on public.playbooks
  for each row execute function public.set_updated_at();

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.set_updated_at();

-- ============================================================
-- Row Level Security — enabled on every table in the exposed schema
-- ============================================================
alter table public.search_runs enable row level security;
alter table public.search_results enable row level security;
alter table public.playbooks enable row level security;
alter table public.app_settings enable row level security;
alter table public.daily_picks enable row level security;

-- --- search_runs: owner manages their own runs ---
drop policy if exists "search_runs_owner_select" on public.search_runs;
create policy "search_runs_owner_select" on public.search_runs
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "search_runs_owner_insert" on public.search_runs;
create policy "search_runs_owner_insert" on public.search_runs
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "search_runs_owner_update" on public.search_runs;
create policy "search_runs_owner_update" on public.search_runs
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "search_runs_owner_delete" on public.search_runs;
create policy "search_runs_owner_delete" on public.search_runs
  for delete to authenticated
  using (user_id = auth.uid());

-- --- search_results / playbooks: read through run ownership ---
drop policy if exists "search_results_owner_select" on public.search_results;
create policy "search_results_owner_select" on public.search_results
  for select to authenticated
  using (exists (
    select 1 from public.search_runs r
    where r.id = run_id and r.user_id = auth.uid()
  ));

drop policy if exists "playbooks_owner_select" on public.playbooks;
create policy "playbooks_owner_select" on public.playbooks
  for select to authenticated
  using (exists (
    select 1 from public.search_runs r
    join public.search_results sr on sr.run_id = r.id
    where sr.id = result_id and r.user_id = auth.uid()
  ));

-- --- app_settings: owner read/manage; counters and key are written by
---     client updates (tier/day rollover) and the Edge Function (key) ---
drop policy if exists "app_settings_owner_select" on public.app_settings;
create policy "app_settings_owner_select" on public.app_settings
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "app_settings_owner_insert" on public.app_settings;
create policy "app_settings_owner_insert" on public.app_settings
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "app_settings_owner_update" on public.app_settings;
create policy "app_settings_owner_update" on public.app_settings
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- --- daily_picks: public content (anon + authenticated read) ---
drop policy if exists "daily_picks_public_read" on public.daily_picks;
create policy "daily_picks_public_read" on public.daily_picks
  for select to anon, authenticated
  using (true);

-- ============================================================
-- Data API grants (new tables are not always exposed by default)
-- service_role bypasses this entirely; clients go through anon/auth
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.search_runs to authenticated;
grant select on public.search_results to authenticated;
grant select on public.playbooks to authenticated;
grant select, insert, update on public.app_settings to authenticated;
grant select on public.daily_picks to anon, authenticated;

-- ============================================================
-- New user → app_settings row (default free tier, 3/day)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
as $$
begin
  insert into public.app_settings (user_id, tier, daily_limit, searches_today)
  values (new.id, 'free', 3, 0);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
