-- Migration to add automation execution structures

-- 1. automation_enrollments (Lead subscription to a flow)
CREATE TABLE IF NOT EXISTS public.automation_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_id UUID NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('active', 'waiting', 'completed', 'canceled', 'failed', 'paused')) DEFAULT 'active',
    current_step_id UUID REFERENCES public.automation_steps(id) ON DELETE SET NULL,
    started_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ,
    canceled_at TIMESTAMPTZ,
    next_execution_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);

-- 2. automation_executions (History of step executions)
CREATE TABLE IF NOT EXISTS public.automation_executions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment_id UUID NOT NULL REFERENCES public.automation_enrollments(id) ON DELETE CASCADE,
    automation_id UUID NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
    step_id UUID REFERENCES public.automation_steps(id) ON DELETE SET NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'canceled')) DEFAULT 'pending',
    scheduled_at TIMESTAMPTZ NOT NULL,
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    failed_at TIMESTAMPTZ,
    error_message TEXT,
    result JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE
);

-- 3. scheduled_actions (Generic future actions queue)
CREATE TABLE IF NOT EXISTS public.scheduled_actions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'canceled')) DEFAULT 'pending',
    scheduled_for TIMESTAMPTZ NOT NULL,
    executed_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS for all
ALTER TABLE public.automation_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.automation_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_actions ENABLE ROW LEVEL SECURITY;

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_enrollments TO authenticated;
GRANT ALL ON public.automation_enrollments TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_executions TO authenticated;
GRANT ALL ON public.automation_executions TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.scheduled_actions TO authenticated;
GRANT ALL ON public.scheduled_actions TO service_role;

-- Multi-tenancy policies
CREATE POLICY "Users can manage their organization enrollments"
ON public.automation_enrollments FOR ALL TO authenticated
USING (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()))
WITH CHECK (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage their organization executions"
ON public.automation_executions FOR ALL TO authenticated
USING (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()))
WITH CHECK (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Users can manage their organization scheduled actions"
ON public.scheduled_actions FOR ALL TO authenticated
USING (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()))
WITH CHECK (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()));

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_enrollments_automation_id ON public.automation_enrollments(automation_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_lead_id ON public.automation_enrollments(lead_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_status ON public.automation_enrollments(status);
CREATE INDEX IF NOT EXISTS idx_enrollments_next_execution ON public.automation_enrollments(next_execution_at);

CREATE INDEX IF NOT EXISTS idx_executions_enrollment_id ON public.automation_executions(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_executions_lead_id ON public.automation_executions(lead_id);
CREATE INDEX IF NOT EXISTS idx_executions_status ON public.automation_executions(status);
CREATE INDEX IF NOT EXISTS idx_executions_scheduled_at ON public.automation_executions(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_scheduled_actions_status ON public.scheduled_actions(status);
CREATE INDEX IF NOT EXISTS idx_scheduled_actions_scheduled_for ON public.scheduled_actions(scheduled_for);

-- Updated_at triggers
CREATE TRIGGER set_automation_enrollments_updated_at BEFORE UPDATE ON public.automation_enrollments FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_automation_executions_updated_at BEFORE UPDATE ON public.automation_executions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER set_scheduled_actions_updated_at BEFORE UPDATE ON public.scheduled_actions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
