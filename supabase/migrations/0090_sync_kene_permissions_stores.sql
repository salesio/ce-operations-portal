-- 0090_sync_kene_permissions_stores.sql
-- Root cause of "full access for ~5 seconds, then tabs shrink":
-- public.users.department_permissions (column) was set to ['*'] by
-- migration 0089, but the Supabase users adapter hydrates
-- department_permissions from the metadata JSON
-- (usersSupabaseAdapter.fromRow: meta.department_permissions), and the
-- Users & Roles save path also writes metadata. The stale metadata list
-- overwrote the wildcard a few seconds after login, during profile
-- hydration. Sync BOTH stores to the wildcard.
-- NOTE: any future SQL edit of department_permissions must update
-- metadata -> 'department_permissions' as well (or use the UI).

begin;

update public.users
set department_permissions = array['*'],
    metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      '["*"]'::jsonb,
      true
    ),
    updated_at = now()
where id = 'c2979caf-5f56-4c41-a273-01b829379caa'
  and lower(email) = 'keneslink@gmail.com';

commit;
