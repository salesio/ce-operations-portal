-- 0089_kene_full_access.sql
-- Pastor Kenechukwu Ume (Group Pastor / Main Pastor): restore FULL access.
-- department_permissions = ['*'] (wildcard) per Super Admin direction:
-- all sections/tabs visible (MAIN, ADMIN, REPORTS, Pastoral Care,
-- Gabinete Pastoral, Cell Ministry, FEVO, DOP, ALEC, Foundation, Media).
-- Scoped to the single user row; reversible by setting an explicit list.

begin;

update public.users
set department_permissions = array['*'],
    updated_at = now()
where id = 'c2979caf-5f56-4c41-a273-01b829379caa'
  and lower(email) = 'keneslink@gmail.com';

commit;
