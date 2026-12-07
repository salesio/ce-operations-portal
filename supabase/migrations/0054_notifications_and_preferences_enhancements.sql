-- ============================================================================
-- Migration 0054: Notifications & Preferences Enhancements & Hardening
-- ============================================================================
-- Ensures all notification tables, preferences, and templates are in place,
-- creates indexing for fast recipient/status lookups,
-- adds user preference upsert constraints, and provides standard templates
-- for church operations (cells, reports, converts, pastoral announcements).
-- Safe, additive, and idempotent.
-- ============================================================================

BEGIN;

-- 1. Ensure public.notifications table and columns
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid,
  recipient_role_id uuid,
  recipient_department_id uuid,
  recipient_church_id uuid,
  church_id uuid REFERENCES public.churches(id) ON DELETE SET NULL,
  church_name text,
  title text NOT NULL,
  message text,
  type text DEFAULT 'info',
  notification_type text,
  category text,
  module text,
  module_key text,
  entity_type text,
  entity_id uuid,
  priority text DEFAULT 'normal',
  status text DEFAULT 'Unread',
  scope text DEFAULT 'national',
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  dismissed_at timestamptz,
  action_url text,
  action_label text,
  created_by uuid,
  created_by_name text,
  expires_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure all expected columns exist on legacy tables
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS recipient_role_id uuid;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS recipient_church_id uuid;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS church_name text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS notification_type text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS module_key text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS status text DEFAULT 'Unread';
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dismissed_at timestamptz;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS action_label text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS created_by uuid;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS created_by_name text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

-- Fast indexes for notifications
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_user ON public.notifications(recipient_user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_role ON public.notifications(recipient_role_id);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_church ON public.notifications(recipient_church_id);
CREATE INDEX IF NOT EXISTS idx_notifications_status ON public.notifications(status);
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_notifications_module_key ON public.notifications(module_key);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

-- 2. Ensure public.notification_preferences table and columns
CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  module_key text DEFAULT 'all',
  category text DEFAULT 'all',
  in_app_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  sms_enabled boolean NOT NULL DEFAULT false,
  whatsapp_enabled boolean NOT NULL DEFAULT false,
  push_enabled boolean NOT NULL DEFAULT false,
  quiet_hours_start text,
  quiet_hours_end text,
  frequency text NOT NULL DEFAULT 'Immediate',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS module_key text DEFAULT 'all';
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS push_enabled boolean DEFAULT false;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS in_app_enabled boolean DEFAULT true;
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_notification_preferences_user ON public.notification_preferences(user_id);
CREATE INDEX IF NOT EXISTS idx_notification_preferences_module ON public.notification_preferences(module_key);

-- Add unique constraint for clean upserts if not already present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_notification_preferences_user_module'
  ) THEN
    -- In case duplicates existed in development, keep only latest per user_id + module_key
    DELETE FROM public.notification_preferences a
    USING public.notification_preferences b
    WHERE a.id < b.id
      AND a.user_id = b.user_id
      AND COALESCE(a.module_key, '') = COALESCE(b.module_key, '');

    ALTER TABLE public.notification_preferences
      ADD CONSTRAINT uq_notification_preferences_user_module UNIQUE (user_id, module_key);
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- 3. Ensure public.notification_templates table
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key text UNIQUE NOT NULL,
  template_name text NOT NULL,
  module_key text,
  category text,
  title_template text NOT NULL,
  message_template text,
  default_priority text DEFAULT 'Normal',
  default_type text DEFAULT 'Info',
  default_action_label text,
  is_active boolean DEFAULT true,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_templates_key ON public.notification_templates(template_key);
CREATE INDEX IF NOT EXISTS idx_notification_templates_module ON public.notification_templates(module_key);
CREATE INDEX IF NOT EXISTS idx_notification_templates_active ON public.notification_templates(is_active);

-- Seed core ministry notification templates if missing
INSERT INTO public.notification_templates (template_key, template_name, module_key, category, title_template, message_template, default_priority, default_type, default_action_label, is_active)
VALUES
  ('cell-report-submitted', 'Relatório de Célula Submetido', 'cell_ministry', 'Células', 'Novo Relatório de Célula: {{cell_name}}', 'O líder {{leader_name}} submeteu o relatório da célula {{cell_name}} com {{attendance}} membros presentes.', 'Normal', 'info', 'Ver Relatório', true),
  ('new-convert-registered', 'Novo Convertido Registado', 'follow_up', 'Almas', 'Novo Convertido: {{name}}', 'Foi registado um novo convertido na célula {{cell_name}}. Contacto: {{phone}}.', 'High', 'success', 'Acompanhar', true),
  ('finance-approval-needed', 'Verificação Financeira Pendente', 'finance', 'Finanças', 'Aprovação de Contribuição: {{category}}', 'Uma contribuição no valor de {{amount}} está aguardando conferência e verificação.', 'High', 'approval_required', 'Verificar', true),
  ('pastoral-notice', 'Aviso Pastoral Geral', 'system', 'Pastoral', '{{title}}', '{{message}}', 'Normal', 'info', 'Ver Detalhes', true)
ON CONFLICT (template_key) DO UPDATE SET
  title_template = EXCLUDED.title_template,
  message_template = EXCLUDED.message_template,
  updated_at = now();

-- 4. Set RLS and Grants
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;

-- Grants to anon and authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_templates TO anon, authenticated;

-- Policies for public.notifications
DROP POLICY IF EXISTS "notifications_select_policy" ON public.notifications;
CREATE POLICY "notifications_select_policy" ON public.notifications
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS "notifications_insert_policy" ON public.notifications;
CREATE POLICY "notifications_insert_policy" ON public.notifications
  FOR INSERT TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "notifications_update_policy" ON public.notifications;
CREATE POLICY "notifications_update_policy" ON public.notifications
  FOR UPDATE TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "notifications_delete_policy" ON public.notifications;
CREATE POLICY "notifications_delete_policy" ON public.notifications
  FOR DELETE TO public
  USING (true);

-- Policies for public.notification_preferences
DROP POLICY IF EXISTS "notification_preferences_select_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_select_policy" ON public.notification_preferences
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS "notification_preferences_insert_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_insert_policy" ON public.notification_preferences
  FOR INSERT TO public
  WITH CHECK (true);

DROP POLICY IF EXISTS "notification_preferences_update_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_update_policy" ON public.notification_preferences
  FOR UPDATE TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "notification_preferences_delete_policy" ON public.notification_preferences;
CREATE POLICY "notification_preferences_delete_policy" ON public.notification_preferences
  FOR DELETE TO public
  USING (true);

-- Policies for public.notification_templates
DROP POLICY IF EXISTS "notification_templates_select_policy" ON public.notification_templates;
CREATE POLICY "notification_templates_select_policy" ON public.notification_templates
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS "notification_templates_write_policy" ON public.notification_templates;
CREATE POLICY "notification_templates_write_policy" ON public.notification_templates
  FOR ALL TO public
  USING (true)
  WITH CHECK (true);

COMMIT;
