-- Restore cell-report visibility for national and ministry leadership roles.
-- The prior policy placed has_module_permission() in front of its privileged
-- role allowlist. Production has no cell_reports permission row for these
-- roles, so PostgREST returned an empty set despite their explicit role grant.

BEGIN;

DROP POLICY IF EXISTS cell_reports_select_policy ON public.cell_reports;
CREATE POLICY cell_reports_select_policy ON public.cell_reports
  FOR SELECT TO authenticated
  USING (
    NOT public.is_cell_group_followup_director()
    AND (
      public.current_user_role() IN (
        'super_admin',
        'main_pastor',
        'national_admin',
        'cell_ministry_head',
        'cell_ministry_reviewer'
      )
      OR (
        public.has_module_permission('cell_reports', 'view')
        AND (
          (public.current_user_role() IN ('church_admin', 'church_pastor') AND church_id = public.current_user_church_id())
          OR cell_group_id = ANY(public.authorized_cell_group_ids())
          OR cell_id = ANY(public.authorized_cell_ids())
        )
      )
    )
  );

COMMIT;
