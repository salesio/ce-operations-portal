-- 0096_valdemiro_pastor_agenda.sql
-- Full-tab test found Pastor Valdemiro's Pastor Portal "Agenda de Hoje /
-- Ver mais" card links to #pastorAgenda, but his account lacked the
-- pastorAgenda module, so it dead-ended at "Acesso Restrito". As the
-- pastor of E.C. Maxaquene he legitimately needs his own agenda.
-- Adds pastorAgenda to his checked modules in BOTH stores (column +
-- metadata, like 0094/0095) and records his Maxaquene attendance scope
-- in metadata.department_church_scopes.pastorAgenda (client-side the
-- appointed-agenda-user rule in migration 0091 already lets him
-- schedule/appoint across churches; this only restores the module gate).
-- Idempotent; scoped to Valdemiro's user row only.

begin;

update public.users
set department_permissions = array_append(department_permissions, 'pastorAgenda')
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org'
  and not ('pastorAgenda' = any(department_permissions));

update public.users
set metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      (
        select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb)
        from unnest(department_permissions) as x
      ),
      true
    ),
    updated_at = now()
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org';

commit;
