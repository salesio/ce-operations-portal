-- 0092_alec_manager_cell_reports.sql
-- Angelica (ALEC Manager) leads a cell (Estrelas de Sião D) and a cell
-- group, but could not submit cell reports:
--  1) Her DB module list had been trimmed to [churchReports, alec], so
--     client gates (cellReports module / create_own) failed. Restore the
--     intended list in BOTH stores (column + metadata; metadata is what
--     the users adapter hydrates from — see migration 0090).
--  2) The alec_manager role had no cell_reports permission row, so the
--     cell_reports INSERT policy's has_module_permission(...,'create')
--     check failed server-side for every ALEC Manager. Add the row
--     (view/create/edit) mirroring other cell-leader roles.
-- Idempotent; scoped to the alec_manager role + Angelica's user row.

begin;

insert into public.permissions (
  role_id, module, can_view, can_create, can_edit, can_delete,
  can_approve, can_verify, can_release_resources, can_export,
  can_manage_settings, scope, conditions, is_sensitive, metadata
)
select r.id, 'cell_reports', true, true, true, false,
       false, false, false, true,
       false, 'all', '{}'::jsonb, false, '{}'::jsonb
from public.roles r
where r.name = 'alec_manager'
  and not exists (
    select 1 from public.permissions p
    where p.role_id = r.id
      and replace(lower(p.module), '_', '') = 'cellreports'
  );

update public.users
set department_permissions = array['cell', 'alec', 'alecRegistration', 'alecScores', 'churchReports', 'cellReports'],
    metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      '["cell", "alec", "alecRegistration", "alecScores", "churchReports", "cellReports"]'::jsonb,
      true
    ),
    updated_at = now()
where id = 'bd91b99f-362f-4eb1-8e5c-c4b125065c8b'
  and lower(email) = 'alec@embaixadadecristo.org';

commit;
