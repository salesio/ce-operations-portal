-- 0094_valdemiro_dual_role.sql
-- Pastor Valdemiro Machava (p.care@embaixadadecristo.org) wears two hats:
--   1) Director of Foundation School + Head of Pastoral Care (national,
--      all churches)
--   2) Pastor of E.C. Maxaquene (local church)
-- Before this fix his DB role was pastoral_care_rector, which the portal
-- maps to a non-pastor role, so the local-pastor shell (and the separated
-- dual-role sidebar/hub, mirroring Pastora Clarrissa) never rendered for
-- him; his checked modules were also church-scoped to Maxaquene only, so
-- his national duties could not see other churches' data.
--
-- Migration 0094 normalises his account:
--  * checked modules restored + extended (foundation_teacher for the
--    Foundation School tabs, sacraments, counseling, finance, reports)
--    in BOTH stores (column + metadata; metadata is what the users
--    adapter hydrates from - see migration 0090);
--  * dual_role / national_duties flags recorded in metadata so the
--    login mapping keeps the portal role Church Pastor (local shell)
--    while carrying the national rector hat;
--  * can_view_all_churches is intentionally NOT set globally - the
--    national scope applies only to foundation/pastoral-care modules
--    (client-side in recordMatchesScope + ensureValdemiroChurchScope);
--    his local-church work stays scoped to E.C. Maxaquene;
--  * role_id is kept (pastoral_care_rector) for audit history; the
--    portal mapping treats this account as Church Pastor + dual role.
-- Idempotent; scoped to Valdemiro's user row only.

begin;

update public.users
set department_permissions = array['pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'foundation_teacher', 'sacraments', 'counseling', 'pastoralCare', 'finance', 'reports'],
    metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'department_permissions', jsonb_build_array('pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'foundation_teacher', 'sacraments', 'counseling', 'pastoralCare', 'finance', 'reports'),
      'role_name', 'Pastor da Igreja Local & Reitor Nacional (Fundação e Cuidados Pastorais)',
      'display_name', 'Pastor Valdemiro Machava',
      'church_name', 'E.C. Maxaquene',
      'is_pastor', true,
      'is_church_pastor', true,
      'is_local_church_head', true,
      'dual_role', true,
      'dual_role_display_name', 'Pastor Valdemiro Machava',
      'national_duties', jsonb_build_object('foundation', true, 'pastoralCare', true),
      'department_church_scopes', '{}'::jsonb
    ),
    updated_at = now()
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org';

commit;
