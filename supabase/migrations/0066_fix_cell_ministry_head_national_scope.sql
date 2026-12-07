-- Migration 0066: Fix Cell Ministry Head National Scope and Role Preservation
-- Ensures Eduarda Paula Manganhela has canonical 'cell_ministry_head' role with full national scope across all cell modules.

UPDATE public.roles
SET default_scope = 'all'
WHERE id = '11111111-1111-1111-1111-111111111110' OR name = 'cell_ministry_head';

INSERT INTO public.permissions (id, role_id, module, scope, can_view, can_create, can_edit, can_delete, can_approve, can_verify, can_export)
VALUES
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'cell', 'all', true, true, true, true, true, true, true),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'cellMinistry', 'all', true, true, true, true, true, true, true),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'cellReports', 'all', true, true, true, true, true, true, true),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'members', 'all', true, true, true, true, true, true, true),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'dashboard', 'all', true, true, true, true, true, true, true),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111110', 'reports', 'all', true, true, true, true, true, true, true)
ON CONFLICT DO NOTHING;

UPDATE public.users
SET
  role_id = '11111111-1111-1111-1111-111111111110',
  department_permissions = ARRAY['cellMinistryHead', 'cellMinistry', 'cellReports', 'cellGroups', 'cellCellsList', 'reports', 'members', 'cell', 'cellEvaluation'],
  metadata = jsonb_build_object(
    'role_name', 'Cell Ministry Head',
    'display_name', 'Eduarda Paula Manganhela',
    'title', 'Responsável do Ministério de Células & Relatórios',
    'can_view_all_churches', true,
    'scope', 'all',
    'default_scope', 'all',
    'cell_id', '83336c21-1928-4d0c-8284-fcb88b770048',
    'cell_name', 'Mulheres Radiantes Visionárias',
    'cell_group_name', 'Mulheres Radiantes',
    'has_dashboard_access', true,
    'department_permissions', ARRAY['cellMinistryHead', 'cellMinistry', 'cellReports', 'cellGroups', 'cellCellsList', 'reports', 'members', 'cell', 'cellEvaluation']
  )
WHERE email ILIKE '%eduardapaula%' OR email ILIKE '%eduarda%';
