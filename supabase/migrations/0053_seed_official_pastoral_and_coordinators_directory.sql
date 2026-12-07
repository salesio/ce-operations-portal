-- ============================================================================
-- Migration: 0053_seed_official_pastoral_and_coordinators_directory.sql
-- Description: Updates pastor_in_charge for all 22 official local churches
--              and records canonical leadership transitions in ministerial_transitions.
-- ============================================================================

BEGIN;

-- 1. Update all 22 churches with official canonical leaders
UPDATE public.churches SET pastor_in_charge = 'Pastor Kene Ume' WHERE id = 'a1111111-1111-4111-8111-111111111101' OR church_name ILIKE '%Maputo Central%';
UPDATE public.churches SET pastor_in_charge = 'Pastor John Macandza' WHERE id = 'a1111111-1111-4111-8111-111111111102' OR (church_name ILIKE '%Matola%' AND church_name NOT ILIKE '%700%');
UPDATE public.churches SET pastor_in_charge = 'Pastora Flavia Laurraine Moneedi' WHERE id = '134ca1e9-1923-4751-a389-2e1f6fd08308' OR church_name ILIKE '%Soveste%';
UPDATE public.churches SET pastor_in_charge = 'Pastor Joaquim Simbe' WHERE id = 'a1111111-1111-4111-8111-111111111103' OR church_name ILIKE '%Khongolote%';
UPDATE public.churches SET pastor_in_charge = 'Coordenadora Stella Texeira' WHERE id = '132f3e3d-02e2-4dfe-9e42-c46fa59f3883' OR church_name ILIKE '%Manhiça%' OR church_name ILIKE '%Manhica%';
UPDATE public.churches SET pastor_in_charge = 'Pastora Herminia Balane' WHERE id = '5bec53aa-8d64-49d9-a065-9670e408fcca' OR church_name ILIKE '%Malhazine%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Armando Maposse' WHERE id IN ('a1111111-1111-4111-8111-111111111105', '1da7c8c8-3723-4259-9634-e19d35246d48') OR church_name ILIKE '%Nampula%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Luis Junior' WHERE id = '66803aaa-ba1d-461f-8ca3-a27311c04fa8' OR church_name ILIKE '%Tete%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Bruno Gomane' WHERE id = '586f3073-f5aa-49a6-b09a-51d5747e9991' OR church_name ILIKE '%Inhambane%';
UPDATE public.churches SET pastor_in_charge = 'Pastor Valdemiro Machava' WHERE id = 'a4b58c3d-5f45-4dfd-9fc3-eef0b28f4394' OR church_name ILIKE '%Maxaquene%';
UPDATE public.churches SET pastor_in_charge = 'Coordenadora Alice Freia' WHERE id = 'ba7a28e9-ccd2-439e-9e78-bf9ab3259d1d' OR church_name ILIKE '%Lichinga%';
UPDATE public.churches SET pastor_in_charge = 'Pastor Maurine Langa' WHERE id = 'a1111111-1111-4111-8111-111111111104' OR church_name ILIKE '%Beira%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Ivan Marquel' WHERE id = 'e30f5af0-5011-4e9b-9257-95a3d5e375ea' OR church_name ILIKE '%Chamanculo%';
UPDATE public.churches SET pastor_in_charge = 'Coordenadora Elsa Cossa' WHERE id = 'a89e625e-e1d6-4b68-a20e-a3897f4ba61e' OR church_name ILIKE '%Matendene%';
UPDATE public.churches SET pastor_in_charge = 'Pastora Clarissa Maungo' WHERE id = '25933efb-20a3-43a4-a610-410360a1df94' OR church_name ILIKE '%Matola 700%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Inancio Joaquim' WHERE id = '01bd4fc6-7ac1-4f34-a370-89cc967727b1' OR church_name ILIKE '%Chimoio%';
UPDATE public.churches SET pastor_in_charge = 'Pastora Reina Ume' WHERE id = 'a1111111-1111-4111-8111-111111111106' OR church_name ILIKE '%Choupal%';
UPDATE public.churches SET pastor_in_charge = 'Coordenadora Catherine Dlamini' WHERE id = 'ff953bf1-7964-4023-be6e-13b5dc7fd5e3' OR church_name ILIKE '%Machava 1%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Nelio Tsope' WHERE id = '285a880a-2cca-4d13-8224-f831ccfeb141' OR church_name ILIKE '%Zona%Verde%';
UPDATE public.churches SET pastor_in_charge = 'Pastora Vania Langa' WHERE id = 'c8bda7f4-be6a-49f8-8485-894e942cb693' OR church_name ILIKE '%Manga%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Paul Gumede' WHERE id = 'd18a9a72-c9c0-4b82-94bc-5e0aeaac3b7f' OR church_name ILIKE '%Dondo%';
UPDATE public.churches SET pastor_in_charge = 'Coordenador Denilson Bila' WHERE id = 'ccf45f8f-8692-4556-a7a4-e98d6cc1d715' OR church_name ILIKE '%Xai%Xai%';

-- 2. Ensure ministerial transition records exist for tracking
INSERT INTO public.ministerial_transitions (
  member_id, person_name, previous_title, previous_role, new_title, new_role, church_id, church_name, transition_date, ordained_by, notes, created_by
)
SELECT
  m.id,
  m.full_name,
  'Membro',
  'Membro Activo',
  m.title,
  CASE
    WHEN m.title ILIKE '%Pastor%' THEN 'Pastor da Igreja Local'
    WHEN m.title ILIKE '%Coordenador%' THEN 'Coordenador da Igreja Local'
    WHEN m.title ILIKE '%Diácono%' OR m.title ILIKE '%Diaconisa%' THEN 'Diácono / Diaconisa'
    ELSE 'Líder Ministerial'
  END,
  m.church_id,
  m.church_name,
  CURRENT_DATE,
  'Pastor Kene Ume',
  'Designação oficial de liderança ministerial das congregações da Embaixada de Cristo Moçambique',
  'Admin Principal'
FROM public.members m
WHERE m.title IN ('Pastor', 'Pastora', 'Coordenador', 'Coordenadora', 'Diácono', 'Diaconisa')
  AND NOT EXISTS (
    SELECT 1 FROM public.ministerial_transitions mt
    WHERE mt.member_id = m.id OR mt.person_name = m.full_name
  );

COMMIT;
