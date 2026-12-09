-- 0082_pastor_agenda.sql
-- Pastor's Agenda / Gabinete Pastoral.
-- Additive only: new tables, no changes to existing modules.
--
-- Rules:
-- - Every new item is approved by the Pastor (or a role with approve permission).
-- - The agenda manager may postpone / cancel / move items sooner after approval.
-- - Recurring series are one row; per-occurrence changes are exceptions.
-- - Soft links to members / cells / cell groups / programs; no writes into them.

BEGIN;

-- 1. Agenda items -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid REFERENCES public.churches(id) ON DELETE SET NULL,
  church_name text,
  item_type text NOT NULL DEFAULT 'other',
  title text NOT NULL,
  description text,
  location text,
  start_at timestamptz NOT NULL,
  end_at timestamptz,
  all_day boolean NOT NULL DEFAULT false,
  audience_kind text,
  member_id uuid,
  member_name text,
  cell_id uuid,
  cell_name text,
  cell_group_id uuid,
  cell_group_name text,
  target_church_id uuid,
  target_church_name text,
  program_id uuid,
  program_name text,
  include_group_cells boolean NOT NULL DEFAULT false,
  expected_people integer NOT NULL DEFAULT 0,
  recurrence_rule text,
  recurrence_until date,
  series_id uuid REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  is_series_template boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Pending',
  requested_by uuid,
  requested_by_name text,
  decided_by uuid,
  decided_by_name text,
  decided_at timestamptz,
  decision_note text,
  proposed_start_at timestamptz,
  proposed_end_at timestamptz,
  proposed_by uuid,
  proposed_by_name text,
  proposed_at timestamptz,
  last_changed_by uuid,
  last_changed_by_name text,
  last_change_reason text,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_by_name text,
  updated_by uuid,
  updated_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pastor_agenda_items_status_check CHECK (
    status IN ('Pending', 'Approved', 'Reschedule Proposed', 'Rejected', 'Cancelled', 'Completed')
  )
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_church ON public.pastor_agenda_items(church_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_start ON public.pastor_agenda_items(start_at);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_status ON public.pastor_agenda_items(status);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_series ON public.pastor_agenda_items(series_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_member ON public.pastor_agenda_items(member_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_cell ON public.pastor_agenda_items(cell_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_items_group ON public.pastor_agenda_items(cell_group_id);

-- 2. Participants -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agenda_item_id uuid NOT NULL REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  member_id uuid,
  name text,
  participant_role text,
  headcount integer NOT NULL DEFAULT 1,
  phone text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_participants_item ON public.pastor_agenda_participants(agenda_item_id);

-- 3. Series exceptions ------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id uuid NOT NULL REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  occurrence_start_at timestamptz NOT NULL,
  action text NOT NULL DEFAULT 'cancelled',
  new_start_at timestamptz,
  new_end_at timestamptz,
  note text,
  created_by uuid,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pastor_agenda_exceptions_action_check CHECK (action IN ('cancelled', 'postponed', 'moved'))
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_exceptions_series ON public.pastor_agenda_exceptions(series_id, occurrence_start_at);

-- 4. History ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agenda_item_id uuid NOT NULL REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  action text NOT NULL DEFAULT 'updated',
  from_status text,
  to_status text,
  from_start_at timestamptz,
  to_start_at timestamptz,
  from_end_at timestamptz,
  to_end_at timestamptz,
  note text,
  actor_user_id uuid,
  actor_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_history_item ON public.pastor_agenda_history(agenda_item_id, created_at DESC);

-- 5. updated_at triggers ----------------------------------------------------
DROP TRIGGER IF EXISTS trg_pastor_agenda_items_updated_at ON public.pastor_agenda_items;
CREATE TRIGGER trg_pastor_agenda_items_updated_at
  BEFORE UPDATE ON public.pastor_agenda_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_pastor_agenda_participants_updated_at ON public.pastor_agenda_participants;
CREATE TRIGGER trg_pastor_agenda_participants_updated_at
  BEFORE UPDATE ON public.pastor_agenda_participants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_pastor_agenda_exceptions_updated_at ON public.pastor_agenda_exceptions;
CREATE TRIGGER trg_pastor_agenda_exceptions_updated_at
  BEFORE UPDATE ON public.pastor_agenda_exceptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 6. Grants: authenticated only (no anonymous access) ----------------------
REVOKE ALL ON TABLE public.pastor_agenda_items FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.pastor_agenda_participants FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.pastor_agenda_exceptions FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.pastor_agenda_history FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pastor_agenda_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pastor_agenda_participants TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pastor_agenda_exceptions TO authenticated;
GRANT SELECT, INSERT ON TABLE public.pastor_agenda_history TO authenticated;
GRANT ALL ON TABLE public.pastor_agenda_items TO service_role;
GRANT ALL ON TABLE public.pastor_agenda_participants TO service_role;
GRANT ALL ON TABLE public.pastor_agenda_exceptions TO service_role;
GRANT ALL ON TABLE public.pastor_agenda_history TO service_role;

-- 7. Row Level Security -----------------------------------------------------
ALTER TABLE public.pastor_agenda_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastor_agenda_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastor_agenda_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastor_agenda_history ENABLE ROW LEVEL SECURITY;

-- Items: read
DROP POLICY IF EXISTS pastor_agenda_items_select_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_select_policy ON public.pastor_agenda_items
  FOR SELECT TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'view')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR church_id = public.current_user_church_id()
      OR church_id IS NULL
    )
  );

-- Items: create
DROP POLICY IF EXISTS pastor_agenda_items_insert_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_insert_policy ON public.pastor_agenda_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_module_permission('pastorAgenda', 'create')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR church_id = public.current_user_church_id()
      OR church_id IS NULL
    )
  );

-- Items: edit or pastoral decision
DROP POLICY IF EXISTS pastor_agenda_items_update_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_update_policy ON public.pastor_agenda_items
  FOR UPDATE TO authenticated
  USING (
    (public.has_module_permission('pastorAgenda', 'edit') OR public.has_module_permission('pastorAgenda', 'approve'))
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR church_id = public.current_user_church_id()
      OR church_id IS NULL
    )
  )
  WITH CHECK (
    (public.has_module_permission('pastorAgenda', 'edit') OR public.has_module_permission('pastorAgenda', 'approve'))
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR church_id = public.current_user_church_id()
      OR church_id IS NULL
    )
  );

-- Items: delete
DROP POLICY IF EXISTS pastor_agenda_items_delete_policy ON public.pastor_agenda_items;
CREATE POLICY pastor_agenda_items_delete_policy ON public.pastor_agenda_items
  FOR DELETE TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'delete')
    AND (
      public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
      OR church_id = public.current_user_church_id()
    )
  );

-- Participants: follow the parent item
DROP POLICY IF EXISTS pastor_agenda_participants_select_policy ON public.pastor_agenda_participants;
CREATE POLICY pastor_agenda_participants_select_policy ON public.pastor_agenda_participants
  FOR SELECT TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'view')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_participants_write_policy ON public.pastor_agenda_participants;
CREATE POLICY pastor_agenda_participants_write_policy ON public.pastor_agenda_participants
  FOR ALL TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'edit')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  )
  WITH CHECK (
    public.has_module_permission('pastorAgenda', 'edit')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

-- Exceptions: follow the parent series
DROP POLICY IF EXISTS pastor_agenda_exceptions_select_policy ON public.pastor_agenda_exceptions;
CREATE POLICY pastor_agenda_exceptions_select_policy ON public.pastor_agenda_exceptions
  FOR SELECT TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'view')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_exceptions_write_policy ON public.pastor_agenda_exceptions;
CREATE POLICY pastor_agenda_exceptions_write_policy ON public.pastor_agenda_exceptions
  FOR ALL TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'edit')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  )
  WITH CHECK (
    public.has_module_permission('pastorAgenda', 'edit')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = series_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

-- History: readable with the item, appendable by managers/deciders
DROP POLICY IF EXISTS pastor_agenda_history_select_policy ON public.pastor_agenda_history;
CREATE POLICY pastor_agenda_history_select_policy ON public.pastor_agenda_history
  FOR SELECT TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'view')
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_history_insert_policy ON public.pastor_agenda_history;
CREATE POLICY pastor_agenda_history_insert_policy ON public.pastor_agenda_history
  FOR INSERT TO authenticated
  WITH CHECK (
    (public.has_module_permission('pastorAgenda', 'edit') OR public.has_module_permission('pastorAgenda', 'approve'))
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_items i
      WHERE i.id = agenda_item_id
        AND (public.current_user_role() IN ('super_admin', 'main_pastor', 'group_pastor', 'national_admin')
             OR i.church_id = public.current_user_church_id()
             OR i.church_id IS NULL)
    )
  );

COMMENT ON TABLE public.pastor_agenda_items IS 'Pastor agenda items; approval required; soft links only to other modules.';
COMMENT ON TABLE public.pastor_agenda_participants IS 'People/groups attending a pastor agenda item (linked or free text).';
COMMENT ON TABLE public.pastor_agenda_exceptions IS 'Per-occurrence overrides for a recurring pastor agenda series.';
COMMENT ON TABLE public.pastor_agenda_history IS 'Append-only decision/change trail for pastor agenda items.';

-- 8. RBAC data for the module (idempotent) ----------------------------------
INSERT INTO public.roles (name, display_name, level, default_scope, is_system_role, status, metadata)
VALUES ('agenda_manager', 'Gestor de Agenda', 10, 'church', true, 'Active', '{"module":"pastorAgenda"}'::jsonb)
ON CONFLICT (name) DO NOTHING;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT id, name FROM public.roles
    WHERE name IN ('super_admin','main_pastor','group_pastor','national_admin','church_admin','church_pastor','agenda_manager')
  LOOP
    DELETE FROM public.permissions WHERE role_id = r.id AND lower(module) = 'pastoragenda';
    INSERT INTO public.permissions (
      role_id, module, can_view, can_create, can_edit, can_delete,
      can_approve, can_verify, can_release_resources, can_export, scope
    ) VALUES (
      r.id, 'pastorAgenda', true,
      r.name IN ('super_admin','main_pastor','group_pastor','national_admin','church_admin','agenda_manager'),
      r.name IN ('super_admin','main_pastor','group_pastor','national_admin','church_admin','agenda_manager'),
      r.name IN ('super_admin','main_pastor','group_pastor','national_admin'),
      r.name IN ('super_admin','main_pastor','group_pastor','national_admin','church_pastor'),
      false, false, true,
      CASE WHEN r.name IN ('super_admin','main_pastor','group_pastor','national_admin') THEN 'all' ELSE 'church' END
    );
  END LOOP;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';
