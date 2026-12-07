-- ============================================================================
-- Migration 0067: Cell Group Leadership Structure & Roles
-- Adds assistant and follow-up director leadership columns to cell_groups
-- ============================================================================

BEGIN;

ALTER TABLE public.cell_groups
  ADD COLUMN IF NOT EXISTS leader_email TEXT,
  ADD COLUMN IF NOT EXISTS leader_id UUID,
  ADD COLUMN IF NOT EXISTS assistant_name TEXT,
  ADD COLUMN IF NOT EXISTS assistant_phone TEXT,
  ADD COLUMN IF NOT EXISTS assistant_email TEXT,
  ADD COLUMN IF NOT EXISTS assistant_id UUID,
  ADD COLUMN IF NOT EXISTS followup_director_name TEXT,
  ADD COLUMN IF NOT EXISTS followup_director_phone TEXT,
  ADD COLUMN IF NOT EXISTS followup_director_email TEXT,
  ADD COLUMN IF NOT EXISTS followup_director_id UUID,
  ADD COLUMN IF NOT EXISTS supervisor TEXT DEFAULT 'Eduarda Pinto';

COMMIT;

NOTIFY pgrst, 'reload schema';
