-- Fix: handle_new_user must run as the function owner (postgres), not as
-- supabase_auth_admin (the GoTrue role that inserts into auth.users).
-- SECURITY INVOKER = default = trigger runs with the caller's privileges,
-- which lack INSERT on public.app_settings → signup 500.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.app_settings (user_id, tier, daily_limit, searches_today)
  values (new.id, 'free', 3, 0);
  return new;
end;
$$;
