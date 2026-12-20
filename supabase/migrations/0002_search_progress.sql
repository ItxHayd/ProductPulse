-- ProductPulse — 0002: in-run step tracking + user-scoped write access
-- The agent pipeline (build step 3) runs inside the search route handler
-- and writes through the user's own session, so it needs insert access to
-- its own run's results/playbooks (RLS enforces run ownership).
-- current_step/step_detail power the /search progress stepper polling.

-- 1) search_runs progress columns
alter table public.search_runs
  add column if not exists current_step int not null default 0
    check (current_step >= 0 and current_step <= 5),
  add column if not exists step_detail text;

comment on column public.search_runs.current_step is
  '0-based index of the step currently running; 5 = all steps done.';
comment on column public.search_runs.step_detail is
  'Short detail line shown under the active step in the stepper.';

-- 2) users may write results/playbooks into their own runs only
grant insert on public.search_results to authenticated;
grant insert on public.playbooks to authenticated;

drop policy if exists "search_results_owner_insert" on public.search_results;
create policy "search_results_owner_insert" on public.search_results
  for insert to authenticated
  with check (exists (
    select 1 from public.search_runs r
    where r.id = run_id and r.user_id = auth.uid()
  ));

drop policy if exists "playbooks_owner_insert" on public.playbooks;
create policy "playbooks_owner_insert" on public.playbooks
  for insert to authenticated
  with check (exists (
    select 1 from public.search_results sr
    join public.search_runs r on r.id = sr.run_id
    where sr.id = result_id and r.user_id = auth.uid()
  ));
