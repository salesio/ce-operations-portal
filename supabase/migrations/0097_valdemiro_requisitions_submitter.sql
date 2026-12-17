-- 0097_valdemiro_requisitions_submitter.sql
-- Pastor Valdemiro (Pastor of E.C. Maxaquene) must be able to SUBMIT
-- requisitions like every local church pastor: they go to HQ, where
-- Pastora Clarrissa (Requisitions Director) triages/forwards them and
-- the Group Pastor (Pr. Kene) gives final approval.
-- Grants him the requisitions module as a LOCAL SUBMITTER ONLY:
--  * checked module added (both stores: column + metadata);
--  * per-user permission row in metadata.permissions: view/create/edit
--    own church requisitions, NO approve/verify/release/review/forward;
--  * department_church_scopes.requisitions = [E.C. Maxaquene] only —
--    he never sees other churches' requisitions, and Clarrissa/Kene
--    keep their HQ powers untouched.
-- Idempotent; scoped to Valdemiro's user row only.

begin;

update public.users
set department_permissions = array_append(department_permissions, 'requisitions')
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org'
  and not ('requisitions' = any(department_permissions));

-- If the append above did not run (already granted), still ensure metadata sync
update public.users
set metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      to_jsonb(department_permissions),
      true
    )
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org';

-- Per-user submitter-only requisitions permission + Maxaquene scope
update public.users
set metadata = jsonb_set(
      jsonb_set(
        coalesce(metadata, '{}'::jsonb),
        '{department_church_scopes}',
        coalesce(metadata->'department_church_scopes', '{}'::jsonb) ||
          jsonb_build_object('requisitions', jsonb_build_array('a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394')),
        true
      ),
      '{permissions}',
      (
        select coalesce(jsonb_agg(elem), '[]'::jsonb)
        from (
          select case
            when elem->>'module' = 'requisitions'
              then elem || '{"can_view":true,"can_create":true,"can_edit":true,"can_delete":false,"can_approve":false,"can_verify":false,"can_release_resources":false,"can_export":false,"can_review":false,"can_forward":false,"scope":"church"}'::jsonb
            else elem
          end as elem
          from jsonb_array_elements(coalesce(metadata->'permissions', '[]'::jsonb)) as elem
          union all
          select '{"module":"requisitions","can_view":true,"can_create":true,"can_edit":true,"can_delete":false,"can_approve":false,"can_verify":false,"can_release_resources":false,"can_export":false,"can_review":false,"can_forward":false,"scope":"church"}'::jsonb
          where not exists (
            select 1 from jsonb_array_elements(coalesce(metadata->'permissions', '[]'::jsonb)) e2
            where e2->>'module' = 'requisitions'
          )
        ) s
      ),
      true
    ),
    updated_at = now()
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org';

commit;
