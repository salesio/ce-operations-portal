-- 0095_valdemiro_local_modules.sql
-- Full-tab test of Pastor Valdemiro's portal found six sidebar entries
-- that dead-ended at "Acesso Restrito": Relatórios de Culto (churchReports),
-- F.E.V.O, Parcerias, Ponto & Assiduidade and Dados da Igreja were in his
-- local-pastor sidebar/workspace but NOT in his checked modules, so the
-- router denied them. Grant those five modules (still Maxaquene-scoped
-- client-side; can_view_all_churches stays false). Requisições is an HQ
-- duty (Pastora Clarrissa) and is intentionally NOT granted here — his
-- sidebar button and workspace routes are removed client-side instead.
-- Syncs BOTH stores (column + metadata), like migration 0094.
-- Idempotent; scoped to Valdemiro's user row only.

begin;

update public.users
set department_permissions = array['pastorPortal', 'members', 'cell', 'cellReports', 'cellMinistry', 'firstTimers', 'followUp', 'foundation', 'foundation_teacher', 'sacraments', 'counseling', 'pastoralCare', 'finance', 'reports', 'churchReports', 'fevo', 'partnership', 'attendance', 'churches'],
    metadata = jsonb_set(
      coalesce(metadata, '{}'::jsonb),
      '{department_permissions}',
      '["pastorPortal", "members", "cell", "cellReports", "cellMinistry", "firstTimers", "followUp", "foundation", "foundation_teacher", "sacraments", "counseling", "pastoralCare", "finance", "reports", "churchReports", "fevo", "partnership", "attendance", "churches"]'::jsonb,
      true
    ),
    updated_at = now()
where id = '38ee3dab-c172-4d78-97a9-aa76c554ce63'
  and lower(email) = 'p.care@embaixadadecristo.org';

commit;
