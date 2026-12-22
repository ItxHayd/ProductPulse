-- ProductPulse — My Searches 3-cap: allow owners to delete their own runs
--
-- 0001_init.sql granted authenticated `select, insert, update` on
-- search_runs but omitted DELETE, so the history prune in
-- POST /api/search ("keep only the 3 most recent runs") failed with
-- "permission denied for table search_runs". The RLS policy
-- search_runs_owner_delete already restricts deletes to the owner's own
-- rows (user_id = auth.uid()); this migration only adds the table grant.
--
-- Apply via Supabase MCP execute_sql / psql, or the Management API:
--   POST https://api.supabase.com/v1/projects/<ref>/database/query
--   (service_role key as Bearer token)

grant delete on public.search_runs to authenticated;
