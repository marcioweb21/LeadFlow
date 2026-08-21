-- Migration to add automation_steps table

CREATE TABLE IF NOT EXISTS public.automation_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    automation_id UUID NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
    step_type TEXT NOT NULL CHECK (step_type IN (
        'trigger', 'delay', 'whatsapp_message', 'whatsapp_audio', 'whatsapp_image', 
        'whatsapp_video', 'whatsapp_file', 'condition', 'task', 'notification', 
        'move_pipeline_stage', 'change_responsible', 'add_tag', 'remove_tag', 
        'update_field', 'end'
    )),
    name TEXT NOT NULL,
    description TEXT,
    position INTEGER NOT NULL,
    configuration JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_steps TO authenticated;
GRANT ALL ON public.automation_steps TO service_role;

-- Enable RLS
ALTER TABLE public.automation_steps ENABLE ROW LEVEL SECURITY;

-- Multi-tenancy policy
-- Note: We link to organization via the automation_flows table relationship
CREATE POLICY "Users can manage steps of their organization automations"
ON public.automation_steps
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.automation_flows f
        WHERE f.id = automation_id
        AND f.organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.automation_flows f
        WHERE f.id = automation_id
        AND f.organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid())
    )
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_automation_steps_automation_id ON public.automation_steps(automation_id);
CREATE INDEX IF NOT EXISTS idx_automation_steps_position ON public.automation_steps(position);
CREATE INDEX IF NOT EXISTS idx_automation_steps_step_type ON public.automation_steps(step_type);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_automation_steps_updated_at
BEFORE UPDATE ON public.automation_steps
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Comments
COMMENT ON TABLE public.automation_steps IS 'Stores individual steps/nodes of an automation flow.';
COMMENT ON COLUMN public.automation_steps.step_type IS 'The logic type of the step (action, delay, trigger, etc).';
COMMENT ON COLUMN public.automation_steps.position IS 'Ordering of the step within the flow.';
COMMENT ON COLUMN public.automation_steps.configuration IS 'Flexible JSON configuration for step parameters.';
