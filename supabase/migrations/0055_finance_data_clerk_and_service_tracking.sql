-- ============================================================================
-- Migration: 0055_finance_data_clerk_and_service_tracking.sql
-- Description: Creates canonical Finance Data Clerk role (Digitador de Finanças
--              & Envelopes) restricted to church-level entry typing, service-specific
--              totals and comparisons, without overall church totals or full reports.
--              Adds service_type tracking column and assigns user
--              freg@embaixadadecristo.org.
-- ============================================================================

BEGIN;

-- 1. Insert role finance_data_clerk
INSERT INTO public.roles (name, display_name, level, default_scope, is_system_role, status)
VALUES ('finance_data_clerk', 'Digitador de Finanças & Envelopes', 25, 'church', true, 'Active')
ON CONFLICT (name) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  level = EXCLUDED.level,
  default_scope = EXCLUDED.default_scope,
  status = 'Active',
  updated_at = now();

-- 2. Insert granular permissions for finance_data_clerk
DO $$
DECLARE
  clerk_role_id uuid;
BEGIN
  SELECT id INTO clerk_role_id FROM public.roles WHERE name = 'finance_data_clerk' LIMIT 1;

  IF clerk_role_id IS NOT NULL THEN
    DELETE FROM public.permissions WHERE role_id = clerk_role_id;

    INSERT INTO public.permissions (role_id, module, can_view, can_create, can_edit, can_delete, can_approve, can_verify, can_release_resources, can_export, scope)
    VALUES
      (clerk_role_id, 'finance', true, true, true, false, false, false, false, false, 'church'),
      (clerk_role_id, 'dashboard', true, false, false, false, false, false, false, false, 'church'),
      (clerk_role_id, 'notifications', true, false, false, false, false, false, false, false, 'church'),
      (clerk_role_id, 'feedback', true, true, false, false, false, false, false, false, 'church');
  END IF;
END $$;

-- 3. Add service_type column to public.finance_records
ALTER TABLE public.finance_records ADD COLUMN IF NOT EXISTS service_type text;
CREATE INDEX IF NOT EXISTS idx_finance_records_service_type ON public.finance_records(service_type);

-- 4. Update or create user account for freg@embaixadadecristo.org
DO $$
DECLARE
  clerk_role_id uuid;
  target_auth_id uuid;
BEGIN
  SELECT id INTO clerk_role_id FROM public.roles WHERE name = 'finance_data_clerk' LIMIT 1;

  -- Find auth user if exists in auth.users
  SELECT id INTO target_auth_id FROM auth.users WHERE LOWER(email) = 'freg@embaixadadecristo.org' LIMIT 1;

  -- Upsert in public.users
  IF EXISTS (SELECT 1 FROM public.users WHERE LOWER(email) = 'freg@embaixadadecristo.org') THEN
    UPDATE public.users SET
      role_id = clerk_role_id,
      auth_user_id = COALESCE(target_auth_id, auth_user_id),
      full_name = 'Junya Clementina Matavel',
      church_id = 'a1111111-1111-4111-8111-111111111101',
      church_name = 'E.C. Maputo Central - Sede',
      has_dashboard_access = true,
      status = 'Active',
      metadata = jsonb_build_object(
        'role_name', 'Digitador de Finanças & Envelopes',
        'display_name', 'Junya Clementina Matavel',
        'cell_name', '1-Queens of Glory Excellency',
        'cell_group_name', 'QOG',
        'church_name', 'E.C. Maputo Central - Sede',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('financeClerk')
      ),
      updated_at = now()
    WHERE LOWER(email) = 'freg@embaixadadecristo.org';
  ELSE
    INSERT INTO public.users (
      id,
      email,
      full_name,
      role_id,
      auth_user_id,
      church_id,
      church_name,
      status,
      has_dashboard_access,
      metadata
    ) VALUES (
      COALESCE(target_auth_id, gen_random_uuid()),
      'freg@embaixadadecristo.org',
      'Junya Clementina Matavel',
      clerk_role_id,
      target_auth_id,
      'a1111111-1111-4111-8111-111111111101',
      'E.C. Maputo Central - Sede',
      'Active',
      true,
      jsonb_build_object(
        'role_name', 'Digitador de Finanças & Envelopes',
        'display_name', 'Junya Clementina Matavel',
        'cell_name', '1-Queens of Glory Excellency',
        'cell_group_name', 'QOG',
        'church_name', 'E.C. Maputo Central - Sede',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('financeClerk')
      )
    );
  END IF;
END $$;

COMMIT;
