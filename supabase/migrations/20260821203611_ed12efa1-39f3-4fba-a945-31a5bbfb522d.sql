-- Migration to add/enhance the automation_flows table

-- Ensure category and status columns exist with constraints
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'automation_flows' AND column_name = 'category') THEN
        ALTER TABLE public.automation_flows ADD COLUMN category TEXT CHECK (category IN ('follow_up', 'appointment', 'reminder', 'commercial', 'other')) DEFAULT 'other';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'automation_flows' AND column_name = 'status') THEN
        ALTER TABLE public.automation_flows ADD COLUMN status TEXT CHECK (status IN ('draft', 'active', 'paused', 'archived')) DEFAULT 'draft';
    END IF;
END $$;

-- Enable RLS and set grants
ALTER TABLE public.automation_flows ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.automation_flows TO authenticated;
GRANT ALL ON public.automation_flows TO service_role;

-- Multi-tenancy policy
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'automation_flows' AND policyname = 'Users can manage their organization automations') THEN
        CREATE POLICY "Users can manage their organization automations"
        ON public.automation_flows
        FOR ALL
        TO authenticated
        USING (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()))
        WITH CHECK (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()));
    END IF;
END $$;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_automation_flows_organization_id ON public.automation_flows(organization_id);
CREATE INDEX IF NOT EXISTS idx_automation_flows_status ON public.automation_flows(status);
CREATE INDEX IF NOT EXISTS idx_automation_flows_is_active ON public.automation_flows(is_active);
CREATE INDEX IF NOT EXISTS idx_automation_flows_category ON public.automation_flows(category);
CREATE INDEX IF NOT EXISTS idx_automation_flows_created_at ON public.automation_flows(created_at);
