ALTER TABLE public.pipelines
  ADD COLUMN IF NOT EXISTS entry_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_pipelines_updated ON public.pipelines;
CREATE TRIGGER trg_pipelines_updated BEFORE UPDATE ON public.pipelines
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.pipeline_stages
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.automation_flows
  ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'flow',
  ADD COLUMN IF NOT EXISTS pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_stage_automation
  ON public.automation_flows(stage_id) WHERE scope = 'stage';

CREATE INDEX IF NOT EXISTS idx_flows_pipeline ON public.automation_flows(pipeline_id);