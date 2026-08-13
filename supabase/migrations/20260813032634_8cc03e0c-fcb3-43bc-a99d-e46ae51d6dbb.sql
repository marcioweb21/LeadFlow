-- 1. Quizzes = funis: segmento e pixel
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS segment text,
  ADD COLUMN IF NOT EXISTS pixel_mode text NOT NULL DEFAULT 'global',
  ADD COLUMN IF NOT EXISTS pixel_id text;

ALTER TABLE public.quizzes DROP CONSTRAINT IF EXISTS quizzes_pixel_mode_check;
ALTER TABLE public.quizzes ADD CONSTRAINT quizzes_pixel_mode_check CHECK (pixel_mode IN ('global','custom'));

-- 2. Leads: atribuição completa
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS segment text,
  ADD COLUMN IF NOT EXISTS funnel_id uuid,
  ADD COLUMN IF NOT EXISTS funnel_name text,
  ADD COLUMN IF NOT EXISTS pixel_id text,
  ADD COLUMN IF NOT EXISTS first_conversion_at timestamptz;

UPDATE public.leads l
SET funnel_id = l.quiz_id,
    funnel_name = q.name,
    segment = COALESCE(l.segment, q.segment)
FROM public.quizzes q
WHERE l.quiz_id = q.id AND l.funnel_id IS NULL;

-- 3. Tipo de etapa da pipeline
ALTER TABLE public.pipeline_stages
  ADD COLUMN IF NOT EXISTS stage_type text NOT NULL DEFAULT 'personalizado';

ALTER TABLE public.pipeline_stages DROP CONSTRAINT IF EXISTS pipeline_stages_stage_type_check;
ALTER TABLE public.pipeline_stages ADD CONSTRAINT pipeline_stages_stage_type_check
  CHECK (stage_type IN ('novo_lead','contato','qualificacao','reuniao','proposta','negociacao','venda','perdido','personalizado'));

UPDATE public.pipeline_stages SET stage_type = CASE key
  WHEN 'entrada' THEN 'novo_lead'
  WHEN 'em_contato' THEN 'contato'
  WHEN 'qualificado' THEN 'qualificacao'
  WHEN 'agendado' THEN 'reuniao'
  WHEN 'confirmado' THEN 'reuniao'
  WHEN 'reuniao_realizada' THEN 'reuniao'
  WHEN 'proposta' THEN 'proposta'
  WHEN 'negociacao' THEN 'negociacao'
  WHEN 'ganho' THEN 'venda'
  WHEN 'perdido' THEN 'perdido'
  ELSE 'personalizado'
END
WHERE stage_type = 'personalizado';

-- 4. Segmentos da agência
CREATE TABLE IF NOT EXISTS public.segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, slug)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.segments TO authenticated;
GRANT ALL ON public.segments TO service_role;
ALTER TABLE public.segments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "segments_org_access" ON public.segments FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

INSERT INTO public.segments (organization_id, name, slug)
SELECT o.id, s.name, s.slug
FROM public.organizations o
CROSS JOIN (VALUES ('Hotelaria','hotelaria'),('Hamburgueria','hamburgueria'),('Paisagismo','paisagismo'),('Arborização','arborizacao'),('Outros','outros')) AS s(name, slug)
ON CONFLICT (organization_id, slug) DO NOTHING;

-- 5. Conversões comerciais (vendas)
CREATE TABLE IF NOT EXISTS public.conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE SET NULL,
  stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  previous_stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  funnel_id uuid,
  funnel_name text,
  quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  segment text,
  value numeric,
  currency text NOT NULL DEFAULT 'BRL',
  occurred_at timestamptz NOT NULL DEFAULT now(),
  owner_id uuid,
  source text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  fbclid text,
  pixel_id text,
  status text NOT NULL DEFAULT 'won',
  meta_status text,
  meta_sent_at timestamptz,
  reverted_at timestamptz,
  revert_reason text,
  revert_stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.conversions DROP CONSTRAINT IF EXISTS conversions_status_check;
ALTER TABLE public.conversions ADD CONSTRAINT conversions_status_check CHECK (status IN ('won','reverted'));

CREATE UNIQUE INDEX IF NOT EXISTS conversions_one_active_per_lead ON public.conversions (lead_id) WHERE status = 'won';
CREATE INDEX IF NOT EXISTS conversions_org_idx ON public.conversions (organization_id, occurred_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversions TO authenticated;
GRANT ALL ON public.conversions TO service_role;
ALTER TABLE public.conversions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "conversions_org_access" ON public.conversions FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE TRIGGER trg_conversions_updated BEFORE UPDATE ON public.conversions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();