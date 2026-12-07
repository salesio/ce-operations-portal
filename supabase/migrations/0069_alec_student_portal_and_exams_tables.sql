-- Migration 0069: ALEC Student Portal, Exam Submissions, Exam Settings (Answer Keys & Class Release)
-- Ensures all ALEC self-registration, student profile, exam settings, and exam submission features
-- have real PostgreSQL tables/columns with PostgREST RLS access.

-- 1. Enrich public.alec_registrations
ALTER TABLE public.alec_registrations
  ADD COLUMN IF NOT EXISTS tratamento text,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS cell_group_id text,
  ADD COLUMN IF NOT EXISTS cell_group_name text,
  ADD COLUMN IF NOT EXISTS cell_id text,
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS foundation_status text,
  ADD COLUMN IF NOT EXISTS baptized boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_partner boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_tither boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_alec_registrations_email ON public.alec_registrations (lower(email));
CREATE INDEX IF NOT EXISTS idx_alec_registrations_user_id ON public.alec_registrations (user_id);

-- 2. Enrich public.alec_scores
ALTER TABLE public.alec_scores
  ADD COLUMN IF NOT EXISTS user_id uuid,
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS tratamento text,
  ADD COLUMN IF NOT EXISTS cell_group_name text;

CREATE INDEX IF NOT EXISTS idx_alec_scores_email ON public.alec_scores (lower(email));
CREATE INDEX IF NOT EXISTS idx_alec_scores_user_id ON public.alec_scores (user_id);

-- 3. Create public.alec_exam_settings (Answer Keys & Lesson Release Controls)
CREATE TABLE IF NOT EXISTS public.alec_exam_settings (
  exam_key text PRIMARY KEY,
  is_unlocked boolean NOT NULL DEFAULT false,
  answer_key jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.alec_exam_settings (exam_key, is_unlocked) VALUES
  ('fase_1_aula_1', true),
  ('fase_1_aula_2', false),
  ('fase_1_aula_3', false),
  ('fase_1_aula_4', false),
  ('fase_2_aula_1', false),
  ('fase_2_aula_2', false),
  ('fase_2_aula_3', false)
ON CONFLICT (exam_key) DO NOTHING;

REVOKE ALL ON TABLE public.alec_exam_settings FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.alec_exam_settings TO anon, authenticated;
GRANT ALL ON TABLE public.alec_exam_settings TO service_role;

ALTER TABLE public.alec_exam_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alec_exam_settings_select_policy ON public.alec_exam_settings;
CREATE POLICY alec_exam_settings_select_policy ON public.alec_exam_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS alec_exam_settings_insert_policy ON public.alec_exam_settings;
CREATE POLICY alec_exam_settings_insert_policy ON public.alec_exam_settings FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS alec_exam_settings_update_policy ON public.alec_exam_settings;
CREATE POLICY alec_exam_settings_update_policy ON public.alec_exam_settings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS alec_exam_settings_delete_policy ON public.alec_exam_settings;
CREATE POLICY alec_exam_settings_delete_policy ON public.alec_exam_settings FOR DELETE TO anon, authenticated USING (true);

-- 4. Create public.alec_exam_submissions (Audit Trail & Student Exam History)
CREATE TABLE IF NOT EXISTS public.alec_exam_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_key text NOT NULL,
  exam_title text,
  score_field text,
  registration_id uuid REFERENCES public.alec_registrations(id) ON DELETE SET NULL,
  score_id uuid REFERENCES public.alec_scores(id) ON DELETE SET NULL,
  user_id uuid,
  email text,
  candidate_name text NOT NULL,
  contacto text,
  church_id uuid REFERENCES public.churches(id) ON DELETE SET NULL,
  church_name text,
  celula text,
  score_pct numeric NOT NULL DEFAULT 0,
  correct_count integer NOT NULL DEFAULT 0,
  graded_count integer NOT NULL DEFAULT 0,
  total_questions integer NOT NULL DEFAULT 0,
  has_answer_key boolean NOT NULL DEFAULT false,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_alec_exam_submissions_exam_key ON public.alec_exam_submissions (exam_key);
CREATE INDEX IF NOT EXISTS idx_alec_exam_submissions_user_id ON public.alec_exam_submissions (user_id);
CREATE INDEX IF NOT EXISTS idx_alec_exam_submissions_email ON public.alec_exam_submissions (lower(email));
CREATE INDEX IF NOT EXISTS idx_alec_exam_submissions_submitted_at ON public.alec_exam_submissions (submitted_at DESC);

REVOKE ALL ON TABLE public.alec_exam_submissions FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.alec_exam_submissions TO anon, authenticated;
GRANT ALL ON TABLE public.alec_exam_submissions TO service_role;

ALTER TABLE public.alec_exam_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alec_exam_submissions_select_policy ON public.alec_exam_submissions;
CREATE POLICY alec_exam_submissions_select_policy ON public.alec_exam_submissions FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS alec_exam_submissions_insert_policy ON public.alec_exam_submissions;
CREATE POLICY alec_exam_submissions_insert_policy ON public.alec_exam_submissions FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS alec_exam_submissions_update_policy ON public.alec_exam_submissions;
CREATE POLICY alec_exam_submissions_update_policy ON public.alec_exam_submissions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS alec_exam_submissions_delete_policy ON public.alec_exam_submissions;
CREATE POLICY alec_exam_submissions_delete_policy ON public.alec_exam_submissions FOR DELETE TO anon, authenticated USING (true);

-- 5. Ensure alec_student role exists in public.roles for admin_provision_user
INSERT INTO public.roles (name, display_name, level, default_scope, is_system_role, status)
VALUES ('alec_student', 'ALEC Student', 10, 'own', false, 'Active')
ON CONFLICT (name) DO NOTHING;

-- 6. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
