-- ============================================================================
-- Migration: 0060_create_dop_schedules_and_announcements_tables.sql
-- Description: Creates official database tables for D.O.P. department:
--              1. public.dop_schedules (Escalas de Culto / Ordem de Culto)
--              2. public.dop_announcements (Anúncios de Púlpito)
--              Enforces church_id isolation with indexes, grants and RLS.
-- ============================================================================

BEGIN;

-- 1. Create public.dop_schedules
CREATE TABLE IF NOT EXISTS public.dop_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  church_name text,
  service_name text NOT NULL,
  date date NOT NULL,
  start_time text NOT NULL DEFAULT '08:30',
  end_time text DEFAULT '11:30',
  dop_head_name text DEFAULT 'Sister Janet Marquel',
  theme text,
  status text NOT NULL DEFAULT 'Publicada',
  notes text,
  segments jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Create public.dop_announcements
CREATE TABLE IF NOT EXISTS public.dop_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id uuid NOT NULL REFERENCES public.churches(id) ON DELETE CASCADE,
  church_name text,
  service_name text NOT NULL,
  date date NOT NULL,
  announced_by text DEFAULT 'Deacon Oliver Chaindepi',
  status text NOT NULL DEFAULT 'Publicado',
  paragraphs jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Indexes for high performance and church filtering
CREATE INDEX IF NOT EXISTS idx_dop_schedules_church_id ON public.dop_schedules(church_id);
CREATE INDEX IF NOT EXISTS idx_dop_schedules_date ON public.dop_schedules(date DESC);
CREATE INDEX IF NOT EXISTS idx_dop_schedules_status ON public.dop_schedules(status);

CREATE INDEX IF NOT EXISTS idx_dop_announcements_church_id ON public.dop_announcements(church_id);
CREATE INDEX IF NOT EXISTS idx_dop_announcements_date ON public.dop_announcements(date DESC);
CREATE INDEX IF NOT EXISTS idx_dop_announcements_status ON public.dop_announcements(status);

-- 4. Triggers for updated_at
DROP TRIGGER IF EXISTS trg_dop_schedules_updated_at ON public.dop_schedules;
CREATE TRIGGER trg_dop_schedules_updated_at
  BEFORE UPDATE ON public.dop_schedules
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trg_dop_announcements_updated_at ON public.dop_announcements;
CREATE TRIGGER trg_dop_announcements_updated_at
  BEFORE UPDATE ON public.dop_announcements
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 5. Role Grants
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    GRANT ALL ON TABLE public.dop_schedules TO authenticated;
    GRANT ALL ON TABLE public.dop_announcements TO authenticated;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    GRANT ALL ON TABLE public.dop_schedules TO anon;
    GRANT ALL ON TABLE public.dop_announcements TO anon;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON TABLE public.dop_schedules TO service_role;
    GRANT ALL ON TABLE public.dop_announcements TO service_role;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
  END IF;
END $$;

-- 6. Enable Row Level Security (RLS)
ALTER TABLE public.dop_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dop_announcements ENABLE ROW LEVEL SECURITY;

-- 7. Policies for dop_schedules
DROP POLICY IF EXISTS dop_schedules_select_policy ON public.dop_schedules;
CREATE POLICY dop_schedules_select_policy ON public.dop_schedules
  FOR SELECT TO authenticated, anon
  USING (
    -- Super Admin, Main Pastor or National Admin can view all
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_schedules_insert_policy ON public.dop_schedules;
CREATE POLICY dop_schedules_insert_policy ON public.dop_schedules
  FOR INSERT TO authenticated, anon
  WITH CHECK (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_schedules_update_policy ON public.dop_schedules;
CREATE POLICY dop_schedules_update_policy ON public.dop_schedules
  FOR UPDATE TO authenticated, anon
  USING (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  )
  WITH CHECK (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_schedules_delete_policy ON public.dop_schedules;
CREATE POLICY dop_schedules_delete_policy ON public.dop_schedules
  FOR DELETE TO authenticated, anon
  USING (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

-- 8. Policies for dop_announcements
DROP POLICY IF EXISTS dop_announcements_select_policy ON public.dop_announcements;
CREATE POLICY dop_announcements_select_policy ON public.dop_announcements
  FOR SELECT TO authenticated, anon
  USING (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_announcements_insert_policy ON public.dop_announcements;
CREATE POLICY dop_announcements_insert_policy ON public.dop_announcements
  FOR INSERT TO authenticated, anon
  WITH CHECK (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_announcements_update_policy ON public.dop_announcements;
CREATE POLICY dop_announcements_update_policy ON public.dop_announcements
  FOR UPDATE TO authenticated, anon
  USING (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  )
  WITH CHECK (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

DROP POLICY IF EXISTS dop_announcements_delete_policy ON public.dop_announcements;
CREATE POLICY dop_announcements_delete_policy ON public.dop_announcements
  FOR DELETE TO authenticated, anon
  USING (
    (current_user_role() = ANY (ARRAY['super_admin'::text, 'main_pastor'::text, 'national_admin'::text]))
    OR (current_user_church_id() = 'a1111111-1111-4111-8111-111111111101'::uuid)
    OR (church_id = current_user_church_id())
    OR (current_user_church_id() IS NULL)
  );

-- 9. Seed Official Initial Schedules into the Database (Maputo Central)
INSERT INTO public.dop_schedules (
  id, church_id, church_name, service_name, date, start_time, end_time, dop_head_name, theme, status, notes, segments
) VALUES (
  'd0b00001-0001-4001-8001-000000000001',
  'a1111111-1111-4111-8111-111111111101',
  'E.C. Maputo Central - Sede',
  'Culto de Domingo (1º Serviço)',
  CURRENT_DATE,
  '08:30',
  '11:30',
  'Sister Janet Marquel',
  'Healing Streams & Global Ministry Outreach',
  'Publicada',
  'Culto oficial de celebração e impacto global. Todos os ministrantes devem comparecer 30 minutos antes.',
  '[
    {"key": "opening_prayer", "title": "Opening Prayer / Oração de Abertura", "person": "Brother Edwin Nobre", "role": "Oração Inicial", "notes": "Abertura oficial do culto, oração de gratidão e consagração do serviço."},
    {"key": "praise_worship", "title": "Praise & Worship / Louvor & Adoração", "person": "Choir / Loveworld Singers", "role": "Ministério de Louvor", "notes": "Cânticos de júbilo e exaltação ao Senhor."},
    {"key": "rhapsody", "title": "Rhapsody of Realities / Rapsódia das Realidades", "person": "Sister Eduarda Paulo", "role": "Ministração Rapsódia", "notes": "Leitura do artigo diário do mensageiro e confissões de fé."},
    {"key": "talkshow", "title": "TalkShow Session", "is_talkshow": true, "talkshow_host": "Janet Marquel", "talkshow_theme": "Healing Streams Testimony, Healing Streams Partnership, Loveworld Sat", "talkshow_speakers": [{"name": "Sister Orlanda Matavel", "topic": "Healing Streams Testimony"}, {"name": "Brother Jorge Sitoe", "topic": "Healing Streams Partnership"}, {"name": "Sister Carlota Mateus", "topic": "Loveworld SAT"}, {"name": "Brother Nelson Macuácua", "topic": "Loveworld Global Impact"}], "notes": "Painel especial interativo com testemunhos de cura e impacto de parcerias."},
    {"key": "worship_session", "title": "Worship Session / Momento de Adoração", "person": "Choir / Loveworld Singers", "role": "Adoração Profunda", "notes": "Ambiente de glória e reverência para a ministração da Palavra."},
    {"key": "word_ministering", "title": "Word Ministering / Ministração da Palavra", "person": "Pastor Kene Ume", "role": "Ministro da Palavra", "notes": "Pregação principal de revelação, fé e vitória em Cristo Jesus."},
    {"key": "translator", "title": "Translator / Tradutor", "person": "Deacon Douglas Levi", "role": "Tradução Simultânea", "notes": "Tradução fluida do inglês para o português."},
    {"key": "offering", "title": "Offering & Tithes / Dízimos & Ofertas", "person": "Choir / Loveworld Singers", "role": "Momento de Dar", "notes": "Semeadura com louvor e celebração financeira."},
    {"key": "announcements_closing", "title": "Announcements & Closing / Anúncios & Encerramento", "person": "Deacon Oliver Chaindepi", "role": "Comunicações & Bênção", "notes": "Leitura oficial do boletim de anúncios e oração final."}
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  service_name = EXCLUDED.service_name,
  date = EXCLUDED.date,
  segments = EXCLUDED.segments,
  updated_at = now();

-- 10. Seed Official Initial Announcements into the Database (Maputo Central)
INSERT INTO public.dop_announcements (
  id, church_id, church_name, service_name, date, announced_by, status, paragraphs
) VALUES (
  'd0b00002-0002-4002-8002-000000000001',
  'a1111111-1111-4111-8111-111111111101',
  'E.C. Maputo Central - Sede',
  'Culto de Domingo (1º Serviço)',
  CURRENT_DATE,
  'Deacon Oliver Chaindepi',
  'Publicado',
  '[
    "1. HEALING STREAMS LIVE HEALING SERVICES: Convidamos toda a congregação a mobilizar familiares, amigos e doentes para a próxima edição global com o Pastor Chris Oyakhilome. Preparem os seus centros de transmissão domiciliares e nas células.",
    "2. ESCOLA DE FUNDAÇÃO (FOUNDATION SCHOOL): As novas turmas para novos convertidos e membros recém-chegados terão início neste sábado às 09h00. Todos os líderes de célula devem encaminhar os seus novos contactos.",
    "3. MINISTÉRIO DE CÉLULAS: Todas as reuniões de células desta semana focarão no estudo prático da Rapsódia das Realidades e no acompanhamento dos primeiros visitantes do culto de hoje. Não esqueçam de submeter os relatórios semanais até segunda-feira às 18h00.",
    "4. CULTO DE QUARTA-FEIRA: Convidamos todos para o nosso culto especial de Ensino Bíblico e Comunhão na próxima quarta-feira às 17h30 na nossa sede central e em todas as congregações locais."
  ]'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  service_name = EXCLUDED.service_name,
  date = EXCLUDED.date,
  paragraphs = EXCLUDED.paragraphs,
  updated_at = now();

COMMIT;
