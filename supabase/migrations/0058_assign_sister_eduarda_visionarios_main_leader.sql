-- ============================================================================
-- Migration: 0058_assign_sister_eduarda_visionarios_main_leader.sql
-- Description: Explicitly ensures Sister Eduarda Paula Manganhela retains both
--              national oversight as Cell Ministry Head and active direct leadership
--              of the Visionários Main cell and Visionários group.
-- ============================================================================

BEGIN;

-- 1. Ensure public.cell_groups has leader information for Visionários
UPDATE public.cell_groups
SET leader_name = 'Eduarda Paula Manganhela',
    leader_phone = '+258 84 924 6778',
    status = 'Active',
    updated_at = NOW()
WHERE id = 'f9f013c8-346f-4567-8911-762379b97d40';

-- 2. Ensure public.cells has leader information for Visionários Main
UPDATE public.cells
SET primary_leader_user_id = '1002af2a-86d0-4654-9aae-351a2dd546e7',
    leader_id = '1002af2a-86d0-4654-9aae-351a2dd546e7',
    leader_name = 'Eduarda Paula Manganhela',
    leader_phone = '+258 84 924 6778',
    status = 'Active',
    updated_at = NOW()
WHERE id = '83336c21-1928-4d0c-8284-fcb88b770048';

-- 3. Update public.users for Sister Eduarda Paula
UPDATE public.users
SET cell_id = '83336c21-1928-4d0c-8284-fcb88b770048',
    cell_group_id = 'f9f013c8-346f-4567-8911-762379b97d40',
    assigned_cells = ARRAY['83336c21-1928-4d0c-8284-fcb88b770048']::text[],
    assigned_cell_groups = ARRAY['f9f013c8-346f-4567-8911-762379b97d40']::text[],
    can_view_all_churches = true,
    updated_at = NOW()
WHERE email = 'eduardapaula.jm@gmail.com' OR id = '1002af2a-86d0-4654-9aae-351a2dd546e7';

-- 4. Upsert cell_user_assignments for Sister Eduarda to Visionários Main
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cell_user_assignments') THEN
    DELETE FROM public.cell_user_assignments
    WHERE user_id = '1002af2a-86d0-4654-9aae-351a2dd546e7' AND cell_id = '83336c21-1928-4d0c-8284-fcb88b770048';

    INSERT INTO public.cell_user_assignments (
      user_id,
      church_id,
      cell_group_id,
      cell_id,
      assignment_role,
      status,
      notes
    ) VALUES (
      '1002af2a-86d0-4654-9aae-351a2dd546e7',
      'a1111111-1111-4111-8111-111111111101',
      'f9f013c8-346f-4567-8911-762379b97d40',
      '83336c21-1928-4d0c-8284-fcb88b770048',
      'cell_leader',
      'Active',
      'Direct cell leader for Visionários Main'
    );
  END IF;
END;
$$;

-- 5. Upsert cell_leaders record for Sister Eduarda
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cell_leaders') THEN
    DELETE FROM public.cell_leaders
    WHERE cell_id = '83336c21-1928-4d0c-8284-fcb88b770048';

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
      observacoes
    ) VALUES (
      'c1002af2-86d0-4654-9aae-351a2dd546e7',
      'a1111111-1111-4111-8111-111111111101',
      'E.C. Maputo Central - Sede',
      'f9f013c8-346f-4567-8911-762379b97d40',
      '83336c21-1928-4d0c-8284-fcb88b770048',
      'Visionários Main',
      'Visionários Main',
      'Eduarda Paula Manganhela',
      'Eduarda Paula Manganhela',
      '+258 84 924 6778',
      '+258 84 924 6778',
      'Irmã',
      'Irmã',
      true,
      'Activo',
      'Active',
      'Líder directa de célula Visionários Main e Responsável Nacional do Ministério de Células'
    );
  END IF;
END;
$$;

-- 6. Record schema migration
INSERT INTO public.schema_meta (key, value)
VALUES ('backend_phase', '58_assign_sister_eduarda_visionarios_main_leader')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();

COMMIT;

NOTIFY pgrst, 'reload schema';
