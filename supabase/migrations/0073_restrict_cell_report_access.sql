-- Restrict cell report data to authenticated users with an explicit role grant
-- and a matching church, cell, or cell-group assignment. Follow-up directors
-- are excluded even when their profile retains an older group-leader grant.

BEGIN;

CREATE OR REPLACE FUNCTION public.is_cell_group_followup_director()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.users u
    LEFT JOIN public.roles r ON r.id = u.role_id
    WHERE u.auth_user_id = auth.uid()
      AND (
        u.role_id = 'fe947228-39a1-4d1a-a483-750070fb3c26'::uuid
        OR lower(coalesce(r.name, '')) IN ('cell_group_followup_director', 'cell_group_follow_up_director')
        OR EXISTS (
          SELECT 1
          FROM public.cell_groups g
          WHERE g.followup_director_id = u.id
             OR (g.followup_director_email IS NOT NULL AND lower(g.followup_director_email) = lower(coalesce(u.email, '')))
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_cell_group_followup_director() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_cell_group_followup_director() TO authenticated, service_role;

-- Cell reports are not a public form in production; anonymous users receive
-- no table privileges or RLS policies.
REVOKE ALL ON TABLE public.cell_reports FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cell_reports TO authenticated;
GRANT ALL ON TABLE public.cell_reports TO service_role;
ALTER TABLE public.cell_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cell_reports_select_policy ON public.cell_reports;
CREATE POLICY cell_reports_select_policy ON public.cell_reports
  FOR SELECT TO authenticated
  USING (
    NOT public.is_cell_group_followup_director()
    AND public.has_module_permission('cell_reports', 'view')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer')
      OR (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
      OR cell_group_id = ANY(public.authorized_cell_group_ids())
      OR cell_id = ANY(public.authorized_cell_ids())
    )
  );

DROP POLICY IF EXISTS cell_reports_insert_policy ON public.cell_reports;
CREATE POLICY cell_reports_insert_policy ON public.cell_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    NOT public.is_cell_group_followup_director()
    AND public.has_module_permission('cell_reports', 'create')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer')
      OR (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
      OR cell_group_id = ANY(public.authorized_cell_group_ids())
      OR cell_id = ANY(public.authorized_cell_ids())
    )
  );

DROP POLICY IF EXISTS cell_reports_update_policy ON public.cell_reports;
CREATE POLICY cell_reports_update_policy ON public.cell_reports
  FOR UPDATE TO authenticated
  USING (
    NOT public.is_cell_group_followup_director()
    AND public.has_module_permission('cell_reports', 'edit')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer')
      OR (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
      OR cell_group_id = ANY(public.authorized_cell_group_ids())
      OR cell_id = ANY(public.authorized_cell_ids())
    )
  )
  WITH CHECK (
    NOT public.is_cell_group_followup_director()
    AND public.has_module_permission('cell_reports', 'edit')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer')
      OR (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
      OR cell_group_id = ANY(public.authorized_cell_group_ids())
      OR cell_id = ANY(public.authorized_cell_ids())
    )
  );

DROP POLICY IF EXISTS cell_reports_delete_policy ON public.cell_reports;
CREATE POLICY cell_reports_delete_policy ON public.cell_reports
  FOR DELETE TO authenticated
  USING (
    NOT public.is_cell_group_followup_director()
    AND public.has_module_permission('cell_reports', 'delete')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'national_admin', 'cell_ministry_head', 'cell_ministry_reviewer')
      OR (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
      OR cell_group_id = ANY(public.authorized_cell_group_ids())
      OR cell_id = ANY(public.authorized_cell_ids())
    )
  );

COMMIT;
