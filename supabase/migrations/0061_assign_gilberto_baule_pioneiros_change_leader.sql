-- ============================================================================
-- Migration: 0061_assign_gilberto_baule_pioneiros_change_leader.sql
-- Description: Assigns Brother Gilberto Baúle as the cell leader for
--              "Pioneiros Change" (cell id: 17de71f5-1926-4b34-8cc6-4c690c3c0262),
--              resolving the previous demo seed mapping to Aminata Chivinda.
-- ============================================================================

BEGIN;

-- 1. Ensure public.cells has correct leader details for Pioneiros Change
UPDATE public.cells
SET primary_leader_user_id = 'u-gilberto-baule-001',
    leader_id = 'u-gilberto-baule-001',
    leader_name = 'Gilberto Baúle',
    leader_phone = '+258 84 567 8901',
    status = 'Active',
    updated_at = NOW()
WHERE id = '17de71f5-1926-4b34-8cc6-4c690c3c0262';

-- 2. Ensure public.cell_action_plans has Gilberto Baúle as leader for Pioneiros Change
UPDATE public.cell_action_plans
SET leader_id = 'u-gilberto-baule-001',
    leader_name = 'Gilberto Baúle'
WHERE cell_id = '17de71f5-1926-4b34-8cc6-4c690c3c0262';

-- 3. Update public.cell_leaders: remove any previous inaccurate entry and insert Gilberto Baúle
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cell_leaders') THEN
    DELETE FROM public.cell_leaders
    WHERE cell_id = '17de71f5-1926-4b34-8cc6-4c690c3c0262';

    INSERT INTO public.cell_leaders (
      id,
      church_id,
      church_name,
      cell_group_id,
      cell_id,
      celula,
      cell_name,
      nome_completo,
      full_name,
      contacto,
      phone,
      titulo,
      treatment,
      e_lider_actual,
      estado,
      status,
      supervisor,
      observacoes
    ) VALUES (
      'd1111111-1111-4111-8111-111111111102',
      'a1111111-1111-4111-8111-111111111101',
      'CE Maputo (Sede Nacional)',
      'ef444bdd-cac5-4f0e-89f8-08d37e97a947',
      '17de71f5-1926-4b34-8cc6-4c690c3c0262',
      'Pioneiros Change',
      'Pioneiros Change',
      'Gilberto Baúle',
      'Gilberto Baúle',
      '+258 84 567 8901',
      '+258 84 567 8901',
      'Irmão',
      'Irmão',
      true,
      'Activo',
      'Active',
      'Pastora Flavia',
      'Líder de Célula Pioneiros Change.'
    );
  END IF;
END;
$$;

-- 4. Upsert cell_user_assignments for Gilberto Baúle
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cell_user_assignments') THEN
    DELETE FROM public.cell_user_assignments
    WHERE cell_id = '17de71f5-1926-4b34-8cc6-4c690c3c0262';

    INSERT INTO public.cell_user_assignments (
      user_id,
      church_id,
      cell_group_id,
      cell_id,
      assignment_role,
      status,
      notes
    ) VALUES (
      'u-gilberto-baule-001',
      'a1111111-1111-4111-8111-111111111101',
      'ef444bdd-cac5-4f0e-89f8-08d37e97a947',
      '17de71f5-1926-4b34-8cc6-4c690c3c0262',
      'cell_leader',
      'Active',
      'Direct cell leader for Pioneiros Change'
    );
  END IF;
END;
$$;

-- 5. Upsert public.users record for Gilberto Baúle
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users') THEN
    UPDATE public.users
    SET cell_id = '17de71f5-1926-4b34-8cc6-4c690c3c0262',
        cell_name = 'Pioneiros Change',
        cell_group_id = 'ef444bdd-cac5-4f0e-89f8-08d37e97a947',
        cell_group_name = 'Pioneiro',
        assigned_cells = ARRAY['17de71f5-1926-4b34-8cc6-4c690c3c0262']::text[],
        assigned_cell_groups = ARRAY['ef444bdd-cac5-4f0e-89f8-08d37e97a947']::text[],
        updated_at = NOW()
    WHERE id = 'u-gilberto-baule-001' OR email = 'pioneiros.change@embaixadadecristo.org';
  END IF;
END;
$$;

COMMIT;
