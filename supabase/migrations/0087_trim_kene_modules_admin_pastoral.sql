-- 0087_trim_kene_modules_admin_pastoral.sql
-- Pastor Kenechukwu Ume (Group Pastor): remove ADMIN-section modules and
-- Pastoral Care / Gabinete Pastoral (Pastor's Agenda) modules from his
-- Users & Roles module list, per Super Admin direction.
-- Remaining: pastorPortal, reports, finance, counseling, sacraments,
-- requisitions, partnership (+ always-on dashboard/feedback/notifications).
-- Idempotent; scoped to the single user row.

begin;

update public.users
set department_permissions = (
  select coalesce(array_agg(m order by ord), '{}'::text[])
  from unnest(coalesce(department_permissions, '{}'::text[])) with ordinality as t(m, ord)
  where m not in (
    'staffHr', 'attendance', 'usersRoles', 'accessControl', 'settings', 'auditLogs',
    'pastoralCare', 'pastoral_care', 'followUp', 'firstTimers', 'pastorAgenda'
  )
),
updated_at = now()
where id = 'c2979caf-5f56-4c41-a273-01b829379caa'
  and lower(email) = 'keneslink@gmail.com';

commit;
