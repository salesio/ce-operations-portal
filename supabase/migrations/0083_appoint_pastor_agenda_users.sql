-- 0083_appoint_pastor_agenda_users.sql
-- Pastor's Agenda: make access appointment-driven.
--
-- The Users & Roles form grants access by storing the module key in
-- public.users.department_permissions. RLS previously only checked the
-- role-level permissions table, so an appointed user whose role had no row
-- would be denied by the database. This migration:
--   1. adds helpers for the appointment and church scope;
--   2. recreates the agenda policies to accept an explicit appointment;
--   3. removes the automatic pastorAgenda permission from broad roles.
-- Additive to the agenda module only; no other module's policies change.

BEGIN;

-- 1. Helpers ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_department_permissions()
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(u.department_permissions, ARRAY[]::text[])
  FROM public.users u
  WHERE u.auth_user_id = auth.uid()
    AND u.status IN ('Active', 'Activo', 'active', 'activo')
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_user_department_permissions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_department_permissions() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_pastor_agenda_appointed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT ('pastorAgenda' = ANY(COALESCE(u.department_permissions, ARRAY[]::text[])))
          OR ('*' = ANY(COALESCE(u.department_permissions, ARRAY[]::text[])))
      FROM public.users u
      WHERE u.auth_user_id = auth.uid()
        AND u.status IN ('Active', 'Activo', 'active', 'activo')
      LIMIT 1
    ),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_pastor_agenda_appointed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_pastor_agenda_appointed() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_access_pastor_agenda(p_church_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    (
      public.has_module_permission('pastorAgenda', 'view')
      OR public.is_pastor_agenda_appointed()
    )
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR p_church_id = public.current_user_church_id()
      OR p_church_id IS NULL
    );
$$;

REVOKE ALL ON FUNCTION public.can_access_pastor_agenda(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_pastor_agenda(uuid) TO authenticated, service_role;

-- 2. Items ------------------------------------------------------------------
DROP POLICY IF EXISTS pastor_agenda_items_select_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_select_policy ON public.pastor_agenda_items
  FOR SELECT TO authenticated
  USING (public.can_access_pastor_agenda(church_id));

DROP POLICY IF EXISTS pastor_agenda_items_insert_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_insert_policy ON public.pastor_agenda_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'create')
      OR public.is_pastor_agenda_appointed()
    )
  );

DROP POLICY IF EXISTS pastor_agenda_items_update_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_update_policy ON public.pastor_agenda_items
  FOR UPDATE TO authenticated
  USING (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
  )
  WITH CHECK (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
  );

DROP POLICY IF EXISTS pastor_agenda_items_delete_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_delete_policy ON public.pastor_agenda_items
  FOR DELETE TO authenticated
  USING (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'delete')
      OR public.is_pastor_agenda_appointed()
    )
  );

-- 3. Participants -----------------------------------------------------------
DROP POLICY IF EXISTS pastor_agenda_participants_select_policy ON public.pastor_agenda_participants;
CREATE POLICY pastor_agenda_participants_select_policy ON public.pastor_agenda_participants
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_participants_write_policy ON public.pastor_agenda_participants;
CREATE POLICY pastor_agenda_participants_write_policy ON public.pastor_agenda_participants
  FOR ALL TO authenticated
  USING (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  )
  WITH CHECK (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

-- 4. Series exceptions ------------------------------------------------------
DROP POLICY IF EXISTS pastor_agenda_exceptions_select_policy ON public.pastor_agenda_exceptions;
CREATE POLICY pastor_agenda_exceptions_select_policy ON public.pastor_agenda_exceptions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_exceptions_write_policy ON public.pastor_agenda_exceptions;
CREATE POLICY pastor_agenda_exceptions_write_policy ON public.pastor_agenda_exceptions
  FOR ALL TO authenticated
  USING (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  )
  WITH CHECK (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

-- 5. History ----------------------------------------------------------------
DROP POLICY IF EXISTS pastor_agenda_history_select_policy ON public.pastor_agenda_history;
CREATE POLICY pastor_agenda_history_select_policy ON public.pastor_agenda_history
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_history_insert_policy ON public.pastor_agenda_history;
CREATE POLICY pastor_agenda_history_insert_policy ON public.pastor_agenda_history
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND public.can_access_pastor_agenda(i.church_id)
    )
  );

-- 6. Keep automatic role permissions only for the pastoral core ------------
DELETE FROM public.permissions p
USING public.roles r
WHERE p.role_id = r.id
  AND lower(p.module) = 'pastoragenda'
  AND r.name NOT IN ('super_admin', 'main_pastor', 'group_pastor', 'agenda_manager');

-- Ensure a group_pastor role, if present, keeps full pastoral access.
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT id FROM public.roles WHERE name = 'group_pastor' LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.permissions
      WHERE role_id = r.id AND lower(module) = 'pastoragenda'
    ) THEN
      INSERT INTO public.permissions (
        role_id, module, can_view, can_create, can_edit, can_delete,
        can_approve, can_verify, can_release_resources, can_export, scope
      ) VALUES (r.id, 'pastorAgenda', true, true, true, true, true, false, false, true, 'all');
    END IF;
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
