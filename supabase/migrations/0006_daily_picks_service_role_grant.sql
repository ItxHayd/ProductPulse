-- 0006_daily_picks_service_role_grant.sql
--
-- WHY:
-- The Daily Picks cron (app/api/cron/daily-picks) writes public.daily_picks
-- through the service_role client. In this Supabase project, service_role has
-- no default privileges on the table, so the first cron upsert fails with:
--
--   upserting daily_picks: permission denied for table daily_picks
--
-- 0001 granted daily_picks to anon/authenticated (public read) only.
-- This grants the service_role write path. The cron publishes via an upsert
-- on (pick_date, position), which needs select + insert + update.
--
-- Apply via the Supabase SQL editor (or psql as postgres / Supabase MCP
-- execute_sql / Management API), once, on the project's database:

grant select, insert, update on public.daily_picks to service_role;
