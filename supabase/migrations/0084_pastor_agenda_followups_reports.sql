-- 0084_pastor_agenda_followups_reports.sql
-- Gabinete Pastoral: follow-up of agenda outcomes + notification queue.
-- Additive only: new tables and two nullable columns on pastor_agenda_items.
--
-- Rules:
-- - Laiza (agenda manager) owns follow-up.
-- - Completing an agenda item creates its follow-up automatically.
-- - Checkpoints default to 7 / 30 / 90 days.
-- - WhatsApp notifications are queued/audited; the in-app center mirrors them.
-- - No records are created in other modules.

BEGIN;

-- 1. Extra contact fields on the agenda item -------------------------------
ALTER TABLE public.pastor_agenda_items
  ADD COLUMN IF NOT EXISTS contact_name text,
  ADD COLUMN IF NOT EXISTS contact_phone text;

-- 2. Follow-ups -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agenda_item_id uuid NOT NULL REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  church_id uuid REFERENCES public.churches(id) ON DELETE SET NULL,
  member_id uuid,
  person_name text,
  phone text,
  motive_category text NOT NULL DEFAULT 'other',
  expected_outcome text,
  outcome_summary text,
  checkpoint_date date,
  next_check_at timestamptz,
  status text NOT NULL DEFAULT 'Pending',
  progress_score integer NOT NULL DEFAULT 0,
  assigned_to_user_id uuid,
  assigned_to_name text,
  last_contact_at timestamptz,
  closed_at timestamptz,
  notes text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_by_name text,
  updated_by uuid,
  updated_by_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pastor_agenda_followups_status_check CHECK (
    status IN ('Pending', 'Contacted', 'InProgress', 'Overcome', 'NoChange', 'NeedsEscalation', 'Closed')
  ),
  CONSTRAINT pastor_agenda_followups_score_check CHECK (progress_score BETWEEN 0 AND 100)
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_followups_item ON public.pastor_agenda_followups(agenda_item_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_followups_church ON public.pastor_agenda_followups(church_id);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_followups_status ON public.pastor_agenda_followups(status);
CREATE INDEX IF NOT EXISTS idx_pastor_agenda_followups_next ON public.pastor_agenda_followups(next_check_at);

-- 3. Follow-up timeline -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_followup_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  followup_id uuid NOT NULL REFERENCES public.pastor_agenda_followups(id) ON DELETE CASCADE,
  entry_date timestamptz NOT NULL DEFAULT now(),
  channel text NOT NULL DEFAULT 'in_person',
  notes text,
  status_from text,
  status_to text,
  score integer,
  author_id uuid,
  author_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_followup_entries_parent ON public.pastor_agenda_followup_entries(followup_id, entry_date DESC);

-- 4. WhatsApp / notification queue ------------------------------------------
CREATE TABLE IF NOT EXISTS public.pastor_agenda_notification_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agenda_item_id uuid REFERENCES public.pastor_agenda_items(id) ON DELETE CASCADE,
  followup_id uuid REFERENCES public.pastor_agenda_followups(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  recipient_user_id uuid,
  recipient_name text,
  phone text,
  message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  provider_message_id text,
  error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pastor_agenda_notification_status_check CHECK (
    status IN ('queued', 'sent', 'failed', 'skipped')
  )
);

CREATE INDEX IF NOT EXISTS idx_pastor_agenda_notification_status ON public.pastor_agenda_notification_queue(status, created_at);

-- 5. updated_at triggers ----------------------------------------------------
DROP TRIGGER IF EXISTS trg_pastor_agenda_followups_updated_at ON public.pastor_agenda_followups;
CREATE TRIGGER trg_pastor_agenda_followups_updated_at
  BEFORE UPDATE ON public.pastor_agenda_followups
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_pastor_agenda_notification_updated_at ON public.pastor_agenda_notification_queue;
CREATE TRIGGER trg_pastor_agenda_notification_updated_at
  BEFORE UPDATE ON public.pastor_agenda_notification_queue
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 6. Grants (authenticated only) -------------------------------------------
REVOKE ALL ON TABLE public.pastor_agenda_followups FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.pastor_agenda_followup_entries FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.pastor_agenda_notification_queue FROM PUBLIC, anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pastor_agenda_followups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pastor_agenda_followup_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.pastor_agenda_notification_queue TO authenticated;
GRANT ALL ON TABLE public.pastor_agenda_followups TO service_role;
GRANT ALL ON TABLE public.pastor_agenda_followup_entries TO service_role;
GRANT ALL ON TABLE public.pastor_agenda_notification_queue TO service_role;

-- 7. RLS --------------------------------------------------------------------
ALTER TABLE public.pastor_agenda_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastor_agenda_followup_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pastor_agenda_notification_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pastor_agenda_followups_select_policy ON public.pastor_agenda_followups;
CREATE POLICY pastor_agenda_followups_select_policy ON public.pastor_agenda_followups
  FOR SELECT TO authenticated
  USING (public.can_access_pastor_agenda(church_id));

DROP POLICY IF EXISTS pastor_agenda_followups_write_policy ON public.pastor_agenda_followups;
CREATE POLICY pastor_agenda_followups_write_policy ON public.pastor_agenda_followups
  FOR ALL TO authenticated
  USING (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
  )
  WITH CHECK (
    public.can_access_pastor_agenda(church_id)
    AND (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
  );

DROP POLICY IF EXISTS pastor_agenda_followup_entries_select_policy ON public.pastor_agenda_followup_entries;
CREATE POLICY pastor_agenda_followup_entries_select_policy ON public.pastor_agenda_followup_entries
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.pastor_agenda_followups f
      WHERE f.id = followup_id AND public.can_access_pastor_agenda(f.church_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_followup_entries_write_policy ON public.pastor_agenda_followup_entries;
CREATE POLICY pastor_agenda_followup_entries_write_policy ON public.pastor_agenda_followup_entries
  FOR ALL TO authenticated
  USING (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_followups f
      WHERE f.id = followup_id AND public.can_access_pastor_agenda(f.church_id)
    )
  )
  WITH CHECK (
    (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
    AND EXISTS (
      SELECT 1 FROM public.pastor_agenda_followups f
      WHERE f.id = followup_id AND public.can_access_pastor_agenda(f.church_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_notification_select_policy ON public.pastor_agenda_notification_queue;
CREATE POLICY pastor_agenda_notification_select_policy ON public.pastor_agenda_notification_queue
  FOR SELECT TO authenticated
  USING (
    public.can_access_pastor_agenda(
      (SELECT i.church_id FROM public.pastor_agenda_items i WHERE i.id = agenda_item_id)
    )
  );

DROP POLICY IF EXISTS pastor_agenda_notification_write_policy ON public.pastor_agenda_notification_queue;
CREATE POLICY pastor_agenda_notification_write_policy ON public.pastor_agenda_notification_queue
  FOR INSERT TO authenticated
  WITH CHECK (
    public.can_access_pastor_agenda(
      (SELECT i.church_id FROM public.pastor_agenda_items i WHERE i.id = agenda_item_id)
    )
    AND (
      public.has_module_permission('pastorAgenda', 'edit')
      OR public.has_module_permission('pastorAgenda', 'approve')
      OR public.is_pastor_agenda_appointed()
    )
  );

DROP POLICY IF EXISTS pastor_agenda_notification_update_policy ON public.pastor_agenda_notification_queue;
CREATE POLICY pastor_agenda_notification_update_policy ON public.pastor_agenda_notification_queue
  FOR UPDATE TO authenticated
  USING (
    public.has_module_permission('pastorAgenda', 'edit')
    OR public.has_module_permission('pastorAgenda', 'approve')
    OR public.is_pastor_agenda_appointed()
  )
  WITH CHECK (
    public.has_module_permission('pastorAgenda', 'edit')
    OR public.has_module_permission('pastorAgenda', 'approve')
    OR public.is_pastor_agenda_appointed()
  );

COMMENT ON TABLE public.pastor_agenda_followups IS 'Outcome follow-up for pastor agenda items (owner: agenda manager).';
COMMENT ON TABLE public.pastor_agenda_followup_entries IS 'Timeline of contacts and progress for a follow-up.';
COMMENT ON TABLE public.pastor_agenda_notification_queue IS 'Audited WhatsApp/in-app notification queue for the pastor agenda.';

COMMIT;

NOTIFY pgrst, 'reload schema';
