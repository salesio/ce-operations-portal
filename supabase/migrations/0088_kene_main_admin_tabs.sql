-- 0088_kene_main_admin_tabs.sql
-- Pastor Kenechukwu Ume (Group Pastor): restore FULL MAIN and ADMIN tabs.
-- MAIN:    dashboard (universal), pastorPortal, churches, members,
--          pastorsDirectory
-- ADMIN:   staffHr, attendance, usersRoles, accessControl, settings,
--          auditLogs
-- Pastoral Care section stays removed (pastoralCare, followUp,
-- firstTimers and pastorAgenda/Gabinete Pastoral remain absent), as do
-- cellMinistry/cellReports/fevo/dop/alec/foundation/media.
-- Previously granted modules are kept:
--   reports, finance, counseling, sacraments, requisitions, partnership
-- Idempotent; scoped to the single user row.

begin;

update public.users
set department_permissions = array[
  'pastorPortal',
  'churches',
  'members',
  'pastorsDirectory',
  'staffHr',
  'attendance',
  'usersRoles',
  'accessControl',
  'settings',
  'auditLogs',
  'reports',
  'finance',
  'counseling',
  'sacraments',
  'requisitions',
  'partnership'
],
updated_at = now()
where id = 'c2979caf-5f56-4c41-a273-01b829379caa'
  and lower(email) = 'keneslink@gmail.com';

commit;
