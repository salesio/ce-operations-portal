-- ============================================================================
-- Migration: 0048_assign_pastor_valdemiro_to_maxaquene.sql
-- Description: Assign Pastor Valdemiro Machava to E.C. Maxaquene while
--              preserving Pastoral Care leadership & grant Pastors Portal
--              access to local pastors.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_maxaquene_church_id uuid := 'a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394'::uuid;
  v_auth_user_id uuid := 'ac47e5fa-f9f5-4d58-ab91-eebcb01f1b01'::uuid;
  v_email text := 'p.care@embaixadadecristo.org';
  v_full_name text := 'Pastor Valdemiro Machava';
  v_church_pastor_role_id uuid := '11111111-1111-1111-1111-111111111107'::uuid;
  v_target_user_id uuid;
BEGIN
  -- 1. Ensure Church Pastor role exists
  INSERT INTO public.roles (id, name, display_name, level, default_scope, is_system_role, status)
  VALUES (v_church_pastor_role_id, 'church_pastor', 'Pastor da Igreja Local (Church Pastor)', 70, 'church', true, 'Active')
  ON CONFLICT (name) DO UPDATE SET
    display_name = EXCLUDED.display_name,
    level = EXCLUDED.level,
    default_scope = EXCLUDED.default_scope,
    status = 'Active',
    updated_at = now();

  -- 2. Seed canonical permissions for church_pastor role (including pastorPortal & local church oversight)
  DELETE FROM public.permissions WHERE role_id = v_church_pastor_role_id;

  INSERT INTO public.permissions (role_id, module, can_view, can_create, can_edit, can_delete, can_approve, can_verify, can_release_resources, can_export, scope)
  VALUES
    (v_church_pastor_role_id, 'dashboard', true, false, false, false, false, false, false, true, 'church'),
    (v_church_pastor_role_id, 'pastor_portal', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'pastorPortal', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'cell_ministry', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'cellMinistry', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'cell_reports', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'cellReports', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'first_timers', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'firstTimers', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'follow_ups', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'followUp', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'foundation_school', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'foundation', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'sacraments', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'counseling', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'pastoral_care', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'pastoralCare', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'fevo', true, true, true, false, true, true, false, true, 'church'),
    (v_church_pastor_role_id, 'reports', true, false, false, false, false, false, false, true, 'church'),
    (v_church_pastor_role_id, 'notifications', true, false, true, false, false, false, false, false, 'church');

  -- 3. Update E.C. Maxaquene church record with Pastor Valdemiro as pastor_in_charge
  UPDATE public.churches
  SET
    pastor_in_charge = v_full_name,
    email = v_email,
    updated_at = now()
  WHERE id = v_maxaquene_church_id
     OR church_name ILIKE '%Maxaquene%'
     OR public_name ILIKE '%Maxaquene%';

  -- 4. Locate or Upsert public.users record for Pastor Valdemiro Machava
  SELECT id INTO v_target_user_id
  FROM public.users
  WHERE auth_user_id = v_auth_user_id
     OR lower(email) = lower(v_email)
     OR lower(email) = 'valdomacha@gmail.com'
  LIMIT 1;

  IF v_target_user_id IS NOT NULL THEN
    UPDATE public.users
    SET
      auth_user_id = v_auth_user_id,
      email = v_email,
      full_name = v_full_name,
      role_id = v_church_pastor_role_id,
      church_id = v_maxaquene_church_id,
      status = 'Active',
      updated_at = now(),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_full_name,
        'title', 'Pastor',
        'tratamento', 'Pastor',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Maxaquene',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'firstTimers', 'followUp', 'foundation', 'sacraments', 'counseling', 'reports', 'pastoralCare')
      )
    WHERE id = v_target_user_id;
  ELSE
    INSERT INTO public.users (
      id,
      auth_user_id,
      email,
      full_name,
      role_id,
      church_id,
      status,
      created_at,
      updated_at,
      metadata
    ) VALUES (
      extensions.gen_random_uuid(),
      v_auth_user_id,
      v_email,
      v_full_name,
      v_church_pastor_role_id,
      v_maxaquene_church_id,
      'Active',
      now(),
      now(),
      jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_full_name,
        'title', 'Pastor',
        'tratamento', 'Pastor',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Maxaquene',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'firstTimers', 'followUp', 'foundation', 'sacraments', 'counseling', 'reports', 'pastoralCare')
      )
    );
  END IF;

  -- 5. Synchronize auth.users raw_user_meta_data if record exists in auth.users
  UPDATE auth.users
  SET
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
      'full_name', v_full_name,
      'name', v_full_name,
      'title', 'Pastor',
      'role', 'Church Pastor',
      'role_name', 'Pastor da Igreja Local (Church Pastor)',
      'church_id', v_maxaquene_church_id,
      'church_name', 'E.C. Maxaquene',
      'is_pastor', true,
      'is_church_pastor', true,
      'is_local_church_head', true
    ),
    updated_at = now()
  WHERE id = v_auth_user_id OR lower(email) = lower(v_email);

END $$;

-- 6. Update Pastoral Care Rector RLS helper function to recognize national pastoral scope & pastor
CREATE OR REPLACE FUNCTION public.has_pastoral_rector_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    LEFT JOIN public.roles r ON r.id = u.role_id
    WHERE u.auth_user_id = auth.uid()
      AND lower(u.status) = 'active'
      AND (
        lower(coalesce(r.name, '')) IN ('super_admin', 'main_pastor', 'pastoral_care_rector', 'reitor')
        OR u.email IN ('p.care@embaixadadecristo.org', 'valdomacha@gmail.com')
        OR (u.metadata->'department_permissions') ? 'pastoralCare'
        OR EXISTS (
          SELECT 1
          FROM public.permissions p
          WHERE p.role_id = r.id
            AND lower(p.module) IN ('firsttimers', 'first_timers', 'pastoral_care', 'counseling', 'foundation', 'sacraments', 'followup', 'follow_up')
            AND p.can_view = true
            AND p.can_approve = true
        )
      )
  );
$$;

-- 7. Schema metadata tracking
INSERT INTO public.schema_meta (key, value)
VALUES ('backend_phase', '48_assign_pastor_valdemiro_to_maxaquene')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

COMMIT;
