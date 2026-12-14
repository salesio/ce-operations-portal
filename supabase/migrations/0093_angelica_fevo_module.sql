-- 0093_angelica_fevo_module.sql
-- Angelica (ALEC Manager) also leads a cell/group and submits FEVO
-- reports for her group, but her module list lacked 'fevo', hiding the
-- FEVO section and blocking the FEVO report form. Add it to BOTH stores
-- (column + metadata; metadata is what the users adapter hydrates from).
-- The alec_manager role already carries a fevo view/create/edit/remove
-- permission row server-side, so no role change is needed.

begin;

update public.users
set department_permissions = array['cell', 'alec', 'alecRegistration', 'alecScores', 'churchReports', 'cellReports', 'fevo'],
    metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      '["cell", "alec", "alecRegistration", "alecScores", "churchReports", "cellReports", "fevo"]'::jsonb,
      true
    ),
    updated_at = now()
where id = 'bd91b99f-362f-4eb1-8e5c-c4b125065c8b'
  and lower(email) = 'alec@embaixadadecristo.org';

commit;
