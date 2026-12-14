-- 0091_pastor_agenda_appointed_any_church.sql
-- Appointed Pastor's Agenda users (explicit 'pastorAgenda' grant in
-- Users & Roles, e.g. the Pastor's PA) schedule the Pastor across
-- churches, so the church-scope restriction in can_access_pastor_agenda
-- must not apply to them. Previously an appointed HQ user submitting an
-- appointment for a branch church was denied by every agenda policy
-- ("You do not have permission to access Pastor Agenda records").
-- Non-appointed users keep the existing church-scope behaviour.

begin;

create or replace function public.can_access_pastor_agenda(p_church_id uuid)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $$
  select
    public.is_pastor_agenda_appointed()
    or (
      public.has_module_permission('pastorAgenda', 'view')
      and (
        public.current_user_role() in ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
        or p_church_id = public.current_user_church_id()
        or p_church_id is null
      )
    );
$$;

revoke all on function public.can_access_pastor_agenda(uuid) from public, anon;
grant execute on function public.can_access_pastor_agenda(uuid) to authenticated, service_role;

commit;
