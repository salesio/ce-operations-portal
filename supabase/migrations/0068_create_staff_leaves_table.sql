-- ============================================================================
-- Migration 0068: Create Staff Leaves Table
-- Adds staff leave management under Requisitions with pastoral decision workflow
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.staff_leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leave_number TEXT UNIQUE NOT NULL,
  staff_id UUID REFERENCES public.staff_members(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  staff_name TEXT NOT NULL,
  staff_role TEXT,
  staff_phone TEXT,
  staff_email TEXT,
  department_id UUID,
  department_name TEXT,
  church_id UUID REFERENCES public.churches(id) ON DELETE SET NULL,
  church_name TEXT,
  leave_type TEXT NOT NULL,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  total_days NUMERIC(6, 2) NOT NULL DEFAULT 1,
  total_hours INTEGER NOT NULL DEFAULT 24,
  reason TEXT NOT NULL,
  covering_staff_name TEXT,
  emergency_contact TEXT,
  attachment_url TEXT,
  status TEXT NOT NULL DEFAULT 'Submetido',
  submitted_at TIMESTAMPTZ DEFAULT now(),
  decided_at TIMESTAMPTZ,
  decided_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  decided_by_name TEXT,
  pastoral_notes TEXT,
  rejection_reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_staff_leaves_staff_id ON public.staff_leaves(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_user_id ON public.staff_leaves(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_church_id ON public.staff_leaves(church_id);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_status ON public.staff_leaves(status);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_start_end ON public.staff_leaves(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_leave_number ON public.staff_leaves(leave_number);

-- Enable RLS
ALTER TABLE public.staff_leaves ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated and anon users to read leaves (access control handled at application layer)
CREATE POLICY "Allow read staff_leaves for all" ON public.staff_leaves
  FOR SELECT TO anon, authenticated
  USING (true);

-- Allow authenticated users to insert leaves
CREATE POLICY "Allow insert staff_leaves for authenticated" ON public.staff_leaves
  FOR INSERT TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to update leaves
CREATE POLICY "Allow update staff_leaves for authenticated" ON public.staff_leaves
  FOR UPDATE TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow service role full access
CREATE POLICY "Allow all staff_leaves for service_role" ON public.staff_leaves
  FOR ALL TO service_role
  USING (true)
  WITH CHECK (true);

-- Seed initial demonstration leaves
INSERT INTO public.staff_leaves (
  leave_number, staff_name, staff_role, staff_phone, staff_email,
  department_name, church_name, leave_type, start_date, end_date,
  total_days, total_hours, reason, covering_staff_name, emergency_contact,
  status, submitted_at, decided_at, decided_by_name, pastoral_notes
) VALUES
(
  'LIC-2026-0001',
  'Irmã Angélica Amilcar Macuacua',
  'ALEC Manager',
  '+258855621609',
  'alec@embaixadadecristo.org',
  'ALEC & Ensino',
  'E.C. Maputo Central - Sede',
  'Licença de Maternidade',
  now() - INTERVAL '10 days',
  now() + INTERVAL '50 days',
  60,
  1440,
  'Licença de Maternidade conforme política institucional para nascimento do filho.',
  'Irmã Janet Marquel',
  '+258 84 555 1234',
  'Aprovado',
  now() - INTERVAL '15 days',
  now() - INTERVAL '12 days',
  'Pastor Kenechukwu Ume',
  'Aprovado com a bênção do Senhor para a família e bebé.'
),
(
  'LIC-2026-0002',
  'Irmão Gilberto Baúle',
  'Líder de Operações',
  '+258 84 207 6940',
  'gilbertobaule.mz@gmail.com',
  'Operações & Instalações',
  'E.C. Maputo Central - Sede',
  'Ausência Temporária / Férias',
  now() + INTERVAL '2 days',
  now() + INTERVAL '9 days',
  7,
  168,
  'Período regulamentar de descanso anual para renovação física e espiritual.',
  'Marcelo Panguene',
  '+258 84 207 6940',
  'Aprovado',
  now() - INTERVAL '4 days',
  now() - INTERVAL '1 days',
  'Pastor Kenechukwu Ume',
  'Aprovado. Tenha um excelente descanso.'
),
(
  'LIC-2026-0003',
  'Eduarda Paula Manganhela',
  'Cell Ministry Head',
  '+258849246778',
  'eduardapaula.jm@gmail.com',
  'Ministério de Células',
  'E.C. Maputo Central - Sede',
  'Ausência Temporária / Férias',
  now() + INTERVAL '1 days',
  now() + INTERVAL '5 days',
  4,
  96,
  'Necessidade de ausência temporária de 4 dias para conferência e retiro familiar.',
  'Zoe Dlamini',
  '+258849246778',
  'Submetido',
  now() - INTERVAL '2 hours',
  NULL,
  NULL,
  NULL
)
ON CONFLICT (leave_number) DO NOTHING;

COMMIT;

NOTIFY pgrst, 'reload schema';
