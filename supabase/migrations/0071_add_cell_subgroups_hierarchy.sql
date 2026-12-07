-- Migration 0071: Cell Subgroups (Senior Cells) hierarchy inside public.cell_groups
-- Supports Cell -> Subgroup -> Main Cell Group without duplicating church totals,
-- and manual promotion from Subgroup to Independent Main Group.

ALTER TABLE public.cell_groups
  ADD COLUMN IF NOT EXISTS parent_group_id uuid REFERENCES public.cell_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS group_type text NOT NULL DEFAULT 'group';

CREATE INDEX IF NOT EXISTS idx_cell_groups_parent_group_id ON public.cell_groups (parent_group_id);

CREATE OR REPLACE FUNCTION public.set_cell_group_hierarchy(
  p_group_id uuid,
  p_parent_group_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type text := CASE WHEN p_parent_group_id IS NOT NULL AND p_parent_group_id <> p_group_id THEN 'subgroup' ELSE 'group' END;
  v_parent uuid := CASE WHEN p_parent_group_id IS NOT NULL AND p_parent_group_id <> p_group_id THEN p_parent_group_id ELSE NULL END;
  v_updated integer := 0;
BEGIN
  UPDATE public.cell_groups
  SET
    parent_group_id = v_parent,
    group_type = v_type,
    metadata = jsonb_set(
      jsonb_set(coalesce(metadata, '{}'::jsonb), '{parent_group_id}', coalesce(to_jsonb(v_parent::text), 'null'::jsonb), true),
      '{group_type}', to_jsonb(v_type), true
    ),
    updated_at = now()
  WHERE id = p_group_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN jsonb_build_object('ok', v_updated > 0, 'group_id', p_group_id, 'parent_group_id', v_parent, 'group_type', v_type);
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_cell_group_hierarchy(uuid, uuid) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
