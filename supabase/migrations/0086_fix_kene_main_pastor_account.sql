-- 0086_fix_kene_main_pastor_account.sql
-- Pastor Kenechukwu Ume (Group Pastor) account-data correction:
-- 1) Assign the main_pastor role (role_id was NULL, so RLS helpers such as
--    current_user_role() returned '' and national-role policy branches
--    could not apply to him).
-- 2) Align department_permissions with the modules the Super Admin
--    unchecked for him in Users & Roles: remove Cell Ministry modules
--    ('cellMinistry', 'cellReports'); FEVO/DOP/ALEC/Foundation/Media were
--    already absent. Dashboard, Reports and Pastor's Portal remain.
-- Idempotent and scoped to the single user row.

begin;

update public.users
set
  role_id = coalesce(
    role_id,
    (select id from public.roles where name = 'main_pastor' order by created_at asc limit 1)
  ),
  department_permissions = array_remove(
    array_remove(coalesce(department_permissions, '{}'::text[]), 'cellMinistry'),
    'cellReports'
  ),
  updated_at = now()
where id = 'c2979caf-5f56-4c41-a273-01b829379caa'
  and lower(email) = 'keneslink@gmail.com';

commit;
