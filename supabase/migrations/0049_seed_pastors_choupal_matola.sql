-- ============================================================================
-- Migration: 0049_seed_pastors_choupal_matola.sql
-- Description: Assign Pastora Reina Ume to E.C. Choupal and Pastora Clarissa
--              to E.C. Matola (with Sede Requisitions scope) while ensuring
--              appropriate church & departmental access.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_choupal_church_id uuid := 'a1111111-1111-4111-8111-111111111106'::uuid;
  v_matola_church_id uuid := 'a1111111-1111-4111-8111-111111111102'::uuid;
  v_sede_church_id uuid := 'a1111111-1111-4111-8111-111111111101'::uuid;

  v_reina_email text := 'reina.ume@embaixadadecristo.org';
  v_reina_name text := 'Pastora Reina Ume';

  v_clarissa_email text := 'clarissa@embaixadadecristo.org';
  v_clarissa_name text := 'Pastora Clarissa';

  v_church_pastor_role_id uuid := '11111111-1111-1111-1111-111111111107'::uuid;
  v_target_user_id uuid;
BEGIN
  -- 1. Update E.C. Choupal church record with Pastora Reina Ume
  UPDATE public.churches
  SET
    pastor_in_charge = v_reina_name,
    email = v_reina_email,
    updated_at = now()
  WHERE id = v_choupal_church_id
     OR church_name ILIKE '%Choupal%'
     OR public_name ILIKE '%Choupal%';

  -- 2. Update E.C. Matola church record with Pastora Clarissa
  UPDATE public.churches
  SET
    pastor_in_charge = v_clarissa_name,
    email = v_clarissa_email,
    updated_at = now()
  WHERE id = v_matola_church_id
     OR church_name ILIKE '%Matola%'
     OR public_name ILIKE '%Matola%';

  -- 3. Locate or Upsert public.users record for Pastora Reina Ume
  SELECT id INTO v_target_user_id
  FROM public.users
  WHERE lower(email) = lower(v_reina_email)
     OR lower(full_name) ILIKE '%Reina%'
  LIMIT 1;

  IF v_target_user_id IS NOT NULL THEN
    UPDATE public.users
    SET
      email = v_reina_email,
      full_name = v_reina_name,
      role_id = v_church_pastor_role_id,
      church_id = v_choupal_church_id,
      status = 'Active',
      updated_at = now(),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_reina_name,
        'title', 'Pastora',
        'tratamento', 'Pastora',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Choupal',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'reports')
      )
    WHERE id = v_target_user_id;
  ELSE
    INSERT INTO public.users (
      id,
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
      v_reina_email,
      v_reina_name,
      v_church_pastor_role_id,
      v_choupal_church_id,
      'Active',
      now(),
      now(),
      jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_reina_name,
        'title', 'Pastora',
        'tratamento', 'Pastora',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Choupal',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'reports')
      )
    );
  END IF;

  -- 4. Locate or Upsert public.users record for Pastora Clarissa
  v_target_user_id := NULL;
  SELECT id INTO v_target_user_id
  FROM public.users
  WHERE lower(email) = lower(v_clarissa_email)
     OR lower(full_name) ILIKE '%Clarissa%'
  LIMIT 1;

  IF v_target_user_id IS NOT NULL THEN
    UPDATE public.users
    SET
      email = v_clarissa_email,
      full_name = v_clarissa_name,
      role_id = v_church_pastor_role_id,
      church_id = v_matola_church_id,
      status = 'Active',
      updated_at = now(),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_clarissa_name,
        'title', 'Pastora',
        'tratamento', 'Pastora',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Matola',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'requisitions', 'reports'),
        'department_church_scopes', jsonb_build_object('requisitions', jsonb_build_array(v_matola_church_id, v_sede_church_id))
      )
    WHERE id = v_target_user_id;
  ELSE
    INSERT INTO public.users (
      id,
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
      v_clarissa_email,
      v_clarissa_name,
      v_church_pastor_role_id,
      v_matola_church_id,
      'Active',
      now(),
      now(),
      jsonb_build_object(
        'role_name', 'Pastor da Igreja Local (Church Pastor)',
        'display_name', v_clarissa_name,
        'title', 'Pastora',
        'tratamento', 'Pastora',
        'is_pastor', true,
        'is_church_pastor', true,
        'is_local_church_head', true,
        'church_name', 'E.C. Matola',
        'has_dashboard_access', true,
        'department_permissions', jsonb_build_array('pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'requisitions', 'reports'),
        'department_church_scopes', jsonb_build_object('requisitions', jsonb_build_array(v_matola_church_id, v_sede_church_id))
      )
    );
  END IF;

END $$;

COMMIT;
