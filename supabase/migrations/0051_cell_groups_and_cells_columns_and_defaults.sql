-- ============================================================================
-- Migration 0051: Fix cell_groups and cells table columns and UUID defaults
-- Ensures public.cell_groups and public.cells accept leader and notes metadata
-- and automatically generate UUIDs on insert if id is not supplied.
-- ============================================================================

BEGIN;

ALTER TABLE public.cell_groups
  ALTER COLUMN id SET DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS leader_name TEXT,
  ADD COLUMN IF NOT EXISTS leader_phone TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.cells
  ALTER COLUMN id SET DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS leader_name TEXT,
  ADD COLUMN IF NOT EXISTS leader_title TEXT,
  ADD COLUMN IF NOT EXISTS leader_phone TEXT,
  ADD COLUMN IF NOT EXISTS meeting_type TEXT DEFAULT 'Presencial',
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

COMMIT;

NOTIFY pgrst, 'reload schema';
