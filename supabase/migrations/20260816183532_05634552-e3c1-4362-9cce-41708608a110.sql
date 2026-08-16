-- Pipelines / etapas: campos de configuração
ALTER TABLE public.pipelines ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.pipelines ADD COLUMN IF NOT EXISTS position integer NOT NULL DEFAULT 0;
ALTER TABLE public.pipeline_stages ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.pipeline_stages ADD COLUMN IF NOT EXISTS sla_hours integer;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS takeover_by uuid;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS takeover_at timestamptz;

-- Fluxos
CREATE TABLE IF NOT EXISTS public.automation_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  trigger_type text NOT NULL DEFAULT 'manual',
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  graph jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  business_hours jsonb NOT NULL DEFAULT '{"enabled":false,"start":"08:00","end":"18:00","days":[1,2,3,4,5]}'::jsonb,
  stop_on_reply boolean NOT NULL DEFAULT true,
  allow_reentry boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_flows TO authenticated;
GRANT ALL ON public.automation_flows TO service_role;
ALTER TABLE public.automation_flows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage flows" ON public.automation_flows FOR ALL TO authenticated
  USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_automation_flows_updated BEFORE UPDATE ON public.automation_flows
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Execuções (leads dentro de um fluxo)
CREATE TABLE IF NOT EXISTS public.automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active',
  current_node_id text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text NOT NULL DEFAULT 'default',
  started_at timestamptz NOT NULL DEFAULT now(),
  paused_by uuid,
  paused_at timestamptz,
  pause_reason text,
  ended_by uuid,
  ended_at timestamptz,
  end_reason text,
  last_action text,
  last_action_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flow_id, lead_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS idx_automation_runs_lead ON public.automation_runs(lead_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_runs TO authenticated;
GRANT ALL ON public.automation_runs TO service_role;
ALTER TABLE public.automation_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage runs" ON public.automation_runs FOR ALL TO authenticated
  USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_automation_runs_updated BEFORE UPDATE ON public.automation_runs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Fila de execução
CREATE TABLE IF NOT EXISTS public.automation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.automation_runs(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  node_id text NOT NULL,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  executed_at timestamptz,
  provider_message_id text,
  idempotency_key text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS idx_automation_jobs_due ON public.automation_jobs(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_automation_jobs_run ON public.automation_jobs(run_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_jobs TO authenticated;
GRANT ALL ON public.automation_jobs TO service_role;
ALTER TABLE public.automation_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage jobs" ON public.automation_jobs FOR ALL TO authenticated
  USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_automation_jobs_updated BEFORE UPDATE ON public.automation_jobs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Log de execução
CREATE TABLE IF NOT EXISTS public.automation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  run_id uuid REFERENCES public.automation_runs(id) ON DELETE CASCADE,
  flow_id uuid REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  node_id text,
  action text NOT NULL,
  status text NOT NULL DEFAULT 'ok',
  message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_automation_logs_run ON public.automation_logs(run_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_logs_lead ON public.automation_logs(lead_id, created_at DESC);
GRANT SELECT ON public.automation_logs TO authenticated;
GRANT ALL ON public.automation_logs TO service_role;
ALTER TABLE public.automation_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read logs" ON public.automation_logs FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id());