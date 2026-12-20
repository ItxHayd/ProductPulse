-- Add "gemini" to the allowed BYO providers.
-- The inline CHECK from 0001_init.sql is named app_settings_byo_provider_check.

alter table public.app_settings
  drop constraint if exists app_settings_byo_provider_check;

alter table public.app_settings
  add constraint app_settings_byo_provider_check
  check (byo_provider in ('openai', 'anthropic', 'gemini'));
