-- ============================================================================
-- Migration: 0057_cell_ministry_head_national_scope.sql
-- Description: Sets national scope ("all") and full oversight permissions for
--              Cell Ministry Head (Head of Cell Reports and Cell Ministry)
--              and updates cell authorization helpers and RLS policies nationwide.
-- ============================================================================

BEGIN;

-- 1. Ensure cell_ministry_head and cell_ministry_reviewer have national scope in public.roles
INSERT INTO public.roles (id, name, display_name, level, default_scope, is_system_role, status)
VALUES
  ('11111111-1111-1111-1111-111111111110', 'cell_ministry_head', 'Cell Ministry Head', 85, 'all', true, 'Active'),
  ('11111111-1111-1111-1111-111111111109', 'cell_ministry_reviewer', 'Cell Ministry Reviewer', 75, 'all', true, 'Active')
ON CONFLICT (name) DO UPDATE
SET display_name = EXCLUDED.display_name,
    level = EXCLUDED.level,
    default_scope = 'all',
    status = 'Active';

UPDATE public.roles
SET default_scope = 'all',
    level = 85
WHERE name = 'cell_ministry_head' OR id = '11111111-1111-1111-1111-111111111110';

UPDATE public.roles
SET default_scope = 'all',
    level = 75
WHERE name = 'cell_ministry_reviewer' OR id = '11111111-1111-1111-1111-111111111109';

-- 2. Seed comprehensive national module permissions for Cell Ministry Head
DO $$
DECLARE
  v_head_role_id uuid := '11111111-1111-1111-1111-111111111110';
  v_reviewer_role_id uuid := '11111111-1111-1111-1111-111111111109';
BEGIN
  -- Insert/update permissions for Cell Ministry Head
  DELETE FROM public.permissions WHERE role_id = v_head_role_id;
  INSERT INTO public.permissions (role_id, module, can_view, can_create, can_edit, can_delete, can_approve, can_verify, can_release_resources, can_export, scope)
  VALUES
    (v_head_role_id, 'dashboard', true, false, false, false, false, false, false, true, 'all'),
    (v_head_role_id, 'cell_portal', true, true, true, true, true, true, false, true, 'all'),
    (v_head_role_id, 'cell_ministry', true, true, true, true, true, true, false, true, 'all'),
    (v_head_role_id, 'cell_reports', true, true, true, false, true, true, false, true, 'all'),
    (v_head_role_id, 'members', true, false, true, false, false, false, false, true, 'all'),
    (v_head_role_id, 'member_candidates', true, true, true, false, true, true, false, true, 'all'),
    (v_head_role_id, 'churches', true, false, false, false, false, false, false, true, 'all'),
    (v_head_role_id, 'reports', true, true, true, false, false, false, false, true, 'all'),
    (v_head_role_id, 'notifications', true, true, true, false, false, false, false, false, 'all');

  -- Insert/update permissions for Cell Ministry Reviewer
  DELETE FROM public.permissions WHERE role_id = v_reviewer_role_id;
  INSERT INTO public.permissions (role_id, module, can_view, can_create, can_edit, can_delete, can_approve, can_verify, can_release_resources, can_export, scope)
  VALUES
    (v_reviewer_role_id, 'dashboard', true, false, false, false, false, false, false, true, 'all'),
    (v_reviewer_role_id, 'cell_portal', true, false, false, false, true, true, false, true, 'all'),
    (v_reviewer_role_id, 'cell_ministry', true, false, false, false, true, true, false, true, 'all'),
    (v_reviewer_role_id, 'cell_reports', true, false, false, false, true, true, false, true, 'all'),
    (v_reviewer_role_id, 'members', true, false, false, false, false, false, false, true, 'all'),
    (v_reviewer_role_id, 'churches', true, false, false, false, false, false, false, true, 'all'),
    (v_reviewer_role_id, 'reports', true, false, false, false, false, false, false, true, 'all'),
    (v_reviewer_role_id, 'notifications', true, false, false, false, false, false, false, false, 'all');
END;
$$;

-- 3. Update public.authorized_cell_ids helper to grant global access to cell ministry leadership
CREATE OR REPLACE FUNCTION public.authorized_cell_ids(p_auth_uid uuid DEFAULT auth.uid())
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u_id uuid;
  u_role text;
  result text[] := '{}';
BEGIN
  IF auth.uid() IS NULL OR p_auth_uid IS DISTINCT FROM auth.uid() THEN
    RETURN '{}';
  END IF;

  SELECT u.id, r.name INTO u_id, u_role
  FROM public.users u
  JOIN public.roles r ON r.id = u.role_id
  WHERE u.auth_user_id = auth.uid()
    AND u.status IN ('Active', 'Activo', 'active', 'activo')
    AND r.status IN ('Active', 'Activo', 'active', 'activo')
  LIMIT 1;

  IF u_id IS NULL OR u_role IS NULL THEN
    RETURN '{}';
  END IF;

  -- Global scope: National administrators & Cell Ministry Heads have global access
  IF u_role IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer') THEN
    SELECT array_agg(DISTINCT id::text) INTO result FROM public.cells;
    RETURN COALESCE(result, '{}');
  END IF;

  SELECT array_agg(DISTINCT c_id) INTO result
  FROM (
    SELECT u.cell_id::text AS c_id FROM public.users u WHERE u.id = u_id AND u.cell_id IS NOT NULL
    UNION
    SELECT unnest(u.assigned_cells) AS c_id FROM public.users u WHERE u.id = u_id
    UNION
    SELECT a.cell_id::text AS c_id FROM public.cell_user_assignments a WHERE a.user_id = u_id AND a.status IN ('Active', 'Activo', 'active', 'activo')
  ) sub
  WHERE c_id IS NOT NULL AND c_id <> '';

  RETURN COALESCE(result, '{}');
END;
$$;

-- 4. Update public.authorized_cell_group_ids helper to grant global access to cell ministry leadership
CREATE OR REPLACE FUNCTION public.authorized_cell_group_ids(p_auth_uid uuid DEFAULT auth.uid())
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  u_id uuid;
  u_role text;
  result text[] := '{}';
BEGIN
  IF auth.uid() IS NULL OR p_auth_uid IS DISTINCT FROM auth.uid() THEN
    RETURN '{}';
  END IF;

  SELECT u.id, r.name INTO u_id, u_role
  FROM public.users u
  JOIN public.roles r ON r.id = u.role_id
  WHERE u.auth_user_id = auth.uid()
    AND u.status IN ('Active', 'Activo', 'active', 'activo')
    AND r.status IN ('Active', 'Activo', 'active', 'activo')
  LIMIT 1;

  IF u_id IS NULL OR u_role IS NULL THEN
    RETURN '{}';
  END IF;

  -- Global scope: National administrators & Cell Ministry Heads have global access
  IF u_role IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer') THEN
    SELECT array_agg(DISTINCT id::text) INTO result FROM public.cell_groups;
    RETURN COALESCE(result, '{}');
  END IF;

  SELECT array_agg(DISTINCT g_id) INTO result
  FROM (
    SELECT u.cell_group_id::text AS g_id FROM public.users u WHERE u.id = u_id AND u.cell_group_id IS NOT NULL
    UNION
    SELECT unnest(u.assigned_cell_groups) AS g_id FROM public.users u WHERE u.id = u_id
    UNION
    SELECT a.cell_group_id::text AS g_id FROM public.cell_user_assignments a WHERE a.user_id = u_id AND a.status IN ('Active', 'Activo', 'active', 'activo') AND a.cell_group_id IS NOT NULL
  ) sub
  WHERE g_id IS NOT NULL AND g_id <> '';

  RETURN COALESCE(result, '{}');
END;
$$;

-- 5. Ensure public.cells and public.cell_groups allow national oversight
GRANT SELECT ON TABLE public.cells TO anon, authenticated;
GRANT SELECT ON TABLE public.cell_groups TO anon, authenticated;

DROP POLICY IF EXISTS cells_read_all ON public.cells;
CREATE POLICY cells_read_all ON public.cells
  FOR SELECT TO authenticated, anon
  USING (true);

DROP POLICY IF EXISTS cell_groups_read_all ON public.cell_groups;
CREATE POLICY cell_groups_read_all ON public.cell_groups
  FOR SELECT TO authenticated, anon
  USING (true);

-- 6. Update user account for Eduarda Paula as Cell Ministry Head with national oversight & Cell Leader of Visionários Main
UPDATE public.users
SET can_view_all_churches = true,
    role_id = '11111111-1111-1111-1111-111111111110',
    department_permissions = ARRAY['cell', 'cellReports', 'cellMinistry', 'cellEvaluation', 'reports', 'members']::text[],
    assigned_cells = ARRAY['83336c21-1928-4d0c-8284-fcb88b770048']::text[],
    assigned_cell_groups = ARRAY['f9f013c8-346f-4567-8911-762379b97d40']::text[],
    cell_id = '83336c21-1928-4d0c-8284-fcb88b770048',
    cell_group_id = 'f9f013c8-346f-4567-8911-762379b97d40'
WHERE email = 'eduardapaula.jm@gmail.com' OR id = '1002af2a-86d0-4654-9aae-351a2dd546e7';

-- 7. Record schema migration
INSERT INTO public.schema_meta (key, value)
VALUES ('backend_phase', '57_cell_ministry_head_national_scope')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

COMMIT;

NOTIFY pgrst, 'reload schema';
