-- ============================================================================
-- Migration 0065: Add Group, Cell, and Participant Details to FEVO Reports
-- ============================================================================

BEGIN;

-- 1. Add missing columns directly to public.fevo_reports
ALTER TABLE public.fevo_reports
  ADD COLUMN IF NOT EXISTS group_id uuid,
  ADD COLUMN IF NOT EXISTS group_name text,
  ADD COLUMN IF NOT EXISTS cell_id uuid,
  ADD COLUMN IF NOT EXISTS cell_name text,
  ADD COLUMN IF NOT EXISTS leader_name text,
  ADD COLUMN IF NOT EXISTS participating_leaders_names text,
  ADD COLUMN IF NOT EXISTS participating_members_names text,
  ADD COLUMN IF NOT EXISTS leaders_present integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS members_present integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS semana_inicio text,
  ADD COLUMN IF NOT EXISTS semana_fim text,
  ADD COLUMN IF NOT EXISTS souls_contacted integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ft_in_church integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS followup_result text,
  ADD COLUMN IF NOT EXISTS souls_evangelized integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS new_converts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS evangelism_location text,
  ADD COLUMN IF NOT EXISTS materials_distributed integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS souls_visited integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS family_members_reached integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS visit_location text,
  ADD COLUMN IF NOT EXISTS visit_result text,
  ADD COLUMN IF NOT EXISTS days_of_prayer integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS average_members_present integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS prayer_focus text,
  ADD COLUMN IF NOT EXISTS prayer_testimonies text;

-- 2. Backfill columns from metadata where present
UPDATE public.fevo_reports
SET
  group_id = COALESCE((metadata->>'group_id')::uuid, group_id),
  group_name = COALESCE(metadata->>'group_name', group_name),
  cell_name = COALESCE(metadata->>'cell_name', cell_name),
  leader_name = COALESCE(metadata->>'leader_name', leader_name),
  participating_leaders_names = COALESCE(metadata->>'participating_leaders_names', participating_leaders_names),
  participating_members_names = COALESCE(metadata->>'participating_members_names', participating_members_names),
  leaders_present = COALESCE((metadata->>'leaders_present')::integer, leaders_present),
  members_present = COALESCE((metadata->>'members_present')::integer, members_present),
  semana_inicio = COALESCE(metadata->>'semana_inicio', semana_inicio),
  semana_fim = COALESCE(metadata->>'semana_fim', semana_fim),
  souls_contacted = COALESCE((metadata->>'souls_contacted')::integer, total_people_contacted, souls_contacted),
  ft_in_church = COALESCE((metadata->>'ft_in_church')::integer, total_first_timers, ft_in_church),
  followup_result = COALESCE(metadata->>'followup_result', followup_result),
  souls_evangelized = COALESCE((metadata->>'souls_evangelized')::integer, total_people_contacted, souls_evangelized),
  new_converts = COALESCE((metadata->>'new_converts')::integer, total_new_converts, new_converts),
  evangelism_location = COALESCE(metadata->>'evangelism_location', evangelism_location),
  materials_distributed = COALESCE((metadata->>'materials_distributed')::integer, materials_distributed),
  souls_visited = COALESCE((metadata->>'souls_visited')::integer, total_people_contacted, souls_visited),
  family_members_reached = COALESCE((metadata->>'family_members_reached')::integer, family_members_reached),
  visit_location = COALESCE(metadata->>'visit_location', visit_location),
  visit_result = COALESCE(metadata->>'visit_result', visit_result),
  days_of_prayer = COALESCE((metadata->>'days_of_prayer')::integer, days_of_prayer),
  average_members_present = COALESCE((metadata->>'average_members_present')::integer, average_members_present),
  prayer_focus = COALESCE(metadata->>'prayer_focus', prayer_focus),
  prayer_testimonies = COALESCE(metadata->>'prayer_testimonies', prayer_testimonies)
WHERE metadata IS NOT NULL AND metadata <> '{}'::jsonb;

-- 3. Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
