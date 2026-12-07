-- Migration: 0052_create_ministerial_transitions_table.sql
-- Description: Create ministerial_transitions table for tracking upgrades and appointments
-- (Member -> Coordinator, Coordinator -> Pastor, Member -> Deacon/Deaconess, etc.)

CREATE TABLE IF NOT EXISTS public.ministerial_transitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID REFERENCES public.members(id) ON DELETE SET NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    person_name TEXT NOT NULL,
    previous_title TEXT,
    previous_role TEXT,
    new_title TEXT NOT NULL,
    new_role TEXT NOT NULL,
    church_id UUID REFERENCES public.churches(id) ON DELETE SET NULL,
    church_name TEXT,
    transition_date DATE NOT NULL DEFAULT CURRENT_DATE,
    ordained_by TEXT,
    notes TEXT,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ministerial_transitions_member_id ON public.ministerial_transitions (member_id);
CREATE INDEX IF NOT EXISTS idx_ministerial_transitions_church_id ON public.ministerial_transitions (church_id);
CREATE INDEX IF NOT EXISTS idx_ministerial_transitions_date ON public.ministerial_transitions (transition_date DESC);

-- Enable Row Level Security
ALTER TABLE public.ministerial_transitions ENABLE ROW LEVEL SECURITY;

-- RLS policies
DROP POLICY IF EXISTS ministerial_transitions_select_all ON public.ministerial_transitions;
CREATE POLICY ministerial_transitions_select_all ON public.ministerial_transitions
    FOR SELECT TO authenticated, anon USING (true);

DROP POLICY IF EXISTS ministerial_transitions_insert_all ON public.ministerial_transitions;
CREATE POLICY ministerial_transitions_insert_all ON public.ministerial_transitions
    FOR INSERT TO authenticated, anon WITH CHECK (true);

DROP POLICY IF EXISTS ministerial_transitions_update_all ON public.ministerial_transitions;
CREATE POLICY ministerial_transitions_update_all ON public.ministerial_transitions
    FOR UPDATE TO authenticated, anon USING (true) WITH CHECK (true);

-- Permissions
GRANT SELECT, INSERT, UPDATE ON TABLE public.ministerial_transitions TO authenticated, anon;
GRANT ALL ON TABLE public.ministerial_transitions TO service_role;
