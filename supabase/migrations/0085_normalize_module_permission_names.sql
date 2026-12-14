-- 0085_normalize_module_permission_names.sql
-- Fix: cell report submissions by national heads (e.g. Cell Ministry Head)
-- were rejected by RLS because permissions are seeded with camelCase module
-- names ('cellReports', 'churchReports') while policies check snake_case
-- ('cell_reports', 'church_reports'). has_module_permission compared only
-- case-insensitively, so 'cellReports' never matched 'cell_reports'.
-- Normalise by also ignoring underscores. Behaviour is otherwise identical.
--
-- Rollback: re-create the function with the previous comparison
-- (lower(p.module) = lower(module_name)).

create or replace function public.has_module_permission(module_name text, action_name text)
 returns boolean
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  rid uuid;
  allowed boolean := false;
begin
  if auth.uid() is null then
    return false;
  end if;

  rid := public.current_app_role_id();
  if rid is null then
    return false;
  end if;

  select case lower(coalesce(action_name, 'view'))
    when 'view' then p.can_view
    when 'create' then p.can_create
    when 'edit' then p.can_edit
    when 'delete' then p.can_delete
    when 'approve' then p.can_approve
    when 'verify' then p.can_verify
    when 'release' then p.can_release_resources
    when 'export' then p.can_export
    when 'manage_settings' then p.can_manage_settings
    else false
  end
  into allowed
  from public.permissions p
  where p.role_id = rid
    and replace(lower(p.module), '_', '') = replace(lower(module_name), '_', '')
  limit 1;

  return coalesce(allowed, false);
end;
$function$;
