CREATE TABLE public.pipeline_meta_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  pipeline_id uuid NOT NULL REFERENCES public.pipelines(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  event_name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  value_mode text NOT NULL DEFAULT 'none',
  fixed_value numeric,
  currency text NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pipeline_id, stage_id, event_name)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pipeline_meta_events TO authenticated;
GRANT ALL ON public.pipeline_meta_events TO service_role;
ALTER TABLE public.pipeline_meta_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage pipeline meta events"
  ON public.pipeline_meta_events FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_pipeline_meta_events_updated BEFORE UPDATE ON public.pipeline_meta_events
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.meta_conversion_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  event_name text NOT NULL,
  event_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  error text,
  value numeric,
  currency text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, stage_id, event_name)
);

GRANT SELECT ON public.meta_conversion_log TO authenticated;
GRANT ALL ON public.meta_conversion_log TO service_role;
ALTER TABLE public.meta_conversion_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read meta conversion log"
  ON public.meta_conversion_log FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id());