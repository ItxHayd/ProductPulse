-- 0006 — allow the second live supplier brand on search_results.
-- The pipeline (lib/pipeline/geekbuying.ts) now tags real listings
-- "GeekBuying", which the inline CHECK from 0001_init.sql rejects.
-- The inline CHECK is named search_results_supplier_check
-- (same pattern as 0004 for byo_provider).

alter table public.search_results
  drop constraint if exists search_results_supplier_check;

alter table public.search_results
  add constraint search_results_supplier_check
  check (supplier in ('CJ Dropshipping', 'AliExpress', 'GeekBuying'));
