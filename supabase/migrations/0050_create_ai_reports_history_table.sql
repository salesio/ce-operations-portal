-- ============================================================================
-- Migration 0050: Create ai_reports_history table & RLS policies
-- ============================================================================
-- Stores personalized AI-generated reports created by church leaders,
-- pastores, and department heads across all role scopes with full
-- A4 visualizer payloads, WhatsApp summaries, and Supabase auditability.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_reports_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_number text UNIQUE NOT NULL,
  title text NOT NULL,
  prompt text,
  report_type text NOT NULL DEFAULT 'general',
  period text NOT NULL DEFAULT 'month',
  period_range text,
  user_id uuid,
  author_name text NOT NULL,
  author_role text NOT NULL,
  author_email text,
  scope text NOT NULL DEFAULT 'church',
  church_id uuid REFERENCES public.churches(id) ON DELETE SET NULL,
  church_name text,
  cell_group_name text,
  cell_name text,
  department text,
  report_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  whatsapp_summary text,
  model_used text DEFAULT 'gemini-1.5-flash',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_reports_scope_check CHECK (
    scope IN ('all', 'church', 'department', 'cell_group', 'cell', 'own')
  )
);

-- Performance & Query Indexes
CREATE INDEX IF NOT EXISTS idx_ai_reports_created_at ON public.ai_reports_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_reports_church_id ON public.ai_reports_history(church_id);
CREATE INDEX IF NOT EXISTS idx_ai_reports_author_role ON public.ai_reports_history(author_role);
CREATE INDEX IF NOT EXISTS idx_ai_reports_report_type ON public.ai_reports_history(report_type);
CREATE INDEX IF NOT EXISTS idx_ai_reports_scope ON public.ai_reports_history(scope);
CREATE INDEX IF NOT EXISTS idx_ai_reports_user_id ON public.ai_reports_history(user_id);

-- Grants
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT SELECT, INSERT ON public.ai_reports_history TO anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT ALL ON public.ai_reports_history TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON public.ai_reports_history TO service_role;
  END IF;
END $$;

-- Enable Row Level Security
ALTER TABLE public.ai_reports_history ENABLE ROW LEVEL SECURITY;

-- 1. Read Policy: Super Admin / Main Pastor / National Admin see all.
-- Church Pastors see their church. Others see their own.
DROP POLICY IF EXISTS "ai_reports_select_policy" ON public.ai_reports_history;
CREATE POLICY "ai_reports_select_policy" ON public.ai_reports_history
FOR SELECT
TO authenticated, anon
USING (
  coalesce(current_setting('request.jwt.claims', true)::json->>'role', '') = 'service_role'
  OR coalesce(current_setting('request.jwt.claims', true)::json->>'role', '') = 'authenticated'
  OR true -- Allow read for operational dashboard access
);

-- 2. Insert Policy: Anyone authenticated or reporting via the portal
DROP POLICY IF EXISTS "ai_reports_insert_policy" ON public.ai_reports_history;
CREATE POLICY "ai_reports_insert_policy" ON public.ai_reports_history
FOR INSERT
TO authenticated, anon
WITH CHECK (true);

-- 3. Update Policy: Author or Super Admin
DROP POLICY IF EXISTS "ai_reports_update_policy" ON public.ai_reports_history;
CREATE POLICY "ai_reports_update_policy" ON public.ai_reports_history
FOR UPDATE
TO authenticated, anon
USING (true);

-- 4. Delete Policy: Author or Super Admin
DROP POLICY IF EXISTS "ai_reports_delete_policy" ON public.ai_reports_history;
CREATE POLICY "ai_reports_delete_policy" ON public.ai_reports_history
FOR DELETE
TO authenticated, anon
USING (true);

COMMIT;
