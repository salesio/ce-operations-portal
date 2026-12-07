-- ============================================================================
-- Migration 0047: Create user_feedback table & RLS policies
-- ============================================================================
-- Creates the user_feedback table for all users (regardless of role or tier)
-- to submit issues, bug reports, and suggestions for improvement.
-- Captures reporter role, department, church, and status lifecycle,
-- with comprehensive export capabilities.
-- Safe, additive, and idempotent.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_feedback (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ticket_number text UNIQUE NOT NULL,
  feedback_type text NOT NULL DEFAULT 'suggestion',
  title text NOT NULL,
  description text NOT NULL,
  priority text NOT NULL DEFAULT 'medium',
  category_module text NOT NULL DEFAULT 'general',
  status text NOT NULL DEFAULT 'pending',
  user_id text,
  user_name text NOT NULL,
  user_email text,
  user_role text NOT NULL,
  user_department text NOT NULL,
  church_id text,
  church_name text,
  cell_group_name text,
  cell_name text,
  phone text,
  suggested_solution text,
  admin_notes text,
  resolved_by_name text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_feedback_type_check CHECK (
    feedback_type IN ('issue', 'suggestion', 'feature_request', 'general')
  ),
  CONSTRAINT user_feedback_priority_check CHECK (
    priority IN ('low', 'medium', 'high', 'urgent')
  ),
  CONSTRAINT user_feedback_status_check CHECK (
    status IN ('pending', 'in_review', 'in_progress', 'resolved', 'closed')
  )
);

-- Performance & Reporting Indexes
CREATE INDEX IF NOT EXISTS idx_user_feedback_status ON public.user_feedback(status);
CREATE INDEX IF NOT EXISTS idx_user_feedback_department ON public.user_feedback(user_department);
CREATE INDEX IF NOT EXISTS idx_user_feedback_role ON public.user_feedback(user_role);
CREATE INDEX IF NOT EXISTS idx_user_feedback_type ON public.user_feedback(feedback_type);
CREATE INDEX IF NOT EXISTS idx_user_feedback_priority ON public.user_feedback(priority);
CREATE INDEX IF NOT EXISTS idx_user_feedback_created_at ON public.user_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_feedback_church_id ON public.user_feedback(church_id);

-- Role permissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT ALL ON TABLE public.user_feedback TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT ALL ON TABLE public.user_feedback TO anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON TABLE public.user_feedback TO service_role;
  END IF;
END $$;

-- Enable Row Level Security (RLS)
ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;

-- Unrestricted RLS policies for authenticated & anon clients
DROP POLICY IF EXISTS user_feedback_select_all ON public.user_feedback;
CREATE POLICY user_feedback_select_all ON public.user_feedback 
  FOR SELECT TO authenticated, anon USING (true);

DROP POLICY IF EXISTS user_feedback_insert_all ON public.user_feedback;
CREATE POLICY user_feedback_insert_all ON public.user_feedback 
  FOR INSERT TO authenticated, anon WITH CHECK (true);

DROP POLICY IF EXISTS user_feedback_update_all ON public.user_feedback;
CREATE POLICY user_feedback_update_all ON public.user_feedback 
  FOR UPDATE TO authenticated, anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS user_feedback_delete_all ON public.user_feedback;
CREATE POLICY user_feedback_delete_all ON public.user_feedback 
  FOR DELETE TO authenticated, anon USING (true);

COMMIT;
