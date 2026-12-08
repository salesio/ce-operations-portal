-- Allow the ALEC Manager role to read church-attendance cell submissions
-- needed to consolidate General Church Reports across churches, while
-- explicitly excluding weekly cell-meeting data.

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
        (
          public.current_user_role() = 'alec_manager'
          OR public.has_module_permission('church_reports', 'view')
        )
        AND lower(coalesce(metadata->>'report_type', '')) <> 'weekly_cell_meeting'
        AND (
          lower(coalesce(metadata->>'report_type', '')) IN ('church_service_attendance', 'church_service')
          OR lower(coalesce(metadata->>'culto', '')) ~ '(domingo|quarta|masterclass|comunh)'
          OR lower(coalesce(observacoes, '')) ~ '(presen[cç]a no culto)'
        )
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
