-- ============================================================================
-- Migration 0064: Add Attendance, Offering, and Title Columns to Church Reports
-- ============================================================================

BEGIN;

-- 1. Add missing columns directly to public.church_reports
ALTER TABLE public.church_reports
  ADD COLUMN IF NOT EXISTS att integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_cells_reported integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS oferta numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS titulo_do_relatorio text,
  ADD COLUMN IF NOT EXISTS origem text DEFAULT 'Portal do Líder de Célula';

-- 2. Backfill columns from metadata where present
UPDATE public.church_reports
SET
  att = COALESCE((metadata->>'att')::integer, att),
  total_cells_reported = COALESCE((metadata->>'total_cells_reported')::integer, total_cells_reported),
  oferta = COALESCE((metadata->>'oferta')::numeric, oferta),
  titulo_do_relatorio = COALESCE(metadata->>'titulo_do_relatorio', titulo_do_relatorio),
  origem = COALESCE(metadata->>'origem', origem)
WHERE metadata IS NOT NULL AND metadata <> '{}'::jsonb;

-- 3. Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
