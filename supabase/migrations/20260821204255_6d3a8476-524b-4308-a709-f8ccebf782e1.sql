-- 1. Ensure RLS is active and robust for all automation tables
-- Standard pattern: USING (organization_id = public.current_org_id())

-- Automation Flows
ALTER TABLE public.automation_flows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org members manage automation_flows" ON public.automation_flows;
CREATE POLICY "org members manage automation_flows" ON public.automation_flows 
  FOR ALL TO authenticated 
  USING (organization_id = public.current_org_id()) 
  WITH CHECK (organization_id = public.current_org_id());

-- Automation Steps (Inherit protection via automation_id check)
ALTER TABLE public.automation_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org members manage automation_steps" ON public.automation_steps;
CREATE POLICY "org members manage automation_steps" ON public.automation_steps 
  FOR ALL TO authenticated 
  USING (EXISTS (
    SELECT 1 FROM public.automation_flows 
    WHERE id = automation_steps.automation_id 
    AND organization_id = public.current_org_id()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.automation_flows 
    WHERE id = automation_steps.automation_id 
    AND organization_id = public.current_org_id()
  ));

-- Automation Enrollments
ALTER TABLE public.automation_enrollments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org members manage automation_enrollments" ON public.automation_enrollments;
CREATE POLICY "org members manage automation_enrollments" ON public.automation_enrollments 
  FOR ALL TO authenticated 
  USING (organization_id = public.current_org_id()) 
  WITH CHECK (organization_id = public.current_org_id());

-- Automation Executions
ALTER TABLE public.automation_executions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org members manage automation_executions" ON public.automation_executions;
CREATE POLICY "org members manage automation_executions" ON public.automation_executions 
  FOR ALL TO authenticated 
  USING (organization_id = public.current_org_id()) 
  WITH CHECK (organization_id = public.current_org_id());

-- Scheduled Actions
ALTER TABLE public.scheduled_actions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "org members manage scheduled_actions" ON public.scheduled_actions;
CREATE POLICY "org members manage scheduled_actions" ON public.scheduled_actions 
  FOR ALL TO authenticated 
  USING (organization_id = public.current_org_id()) 
  WITH CHECK (organization_id = public.current_org_id());

-- 2. Add Cross-Table Integrity Constraints (Validation Functions/Triggers)

-- Prevent enrolling a lead from a different organization
CREATE OR REPLACE FUNCTION public.check_enrollment_integrity()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.leads 
    WHERE id = NEW.lead_id 
    AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Lead organization mismatch';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM public.automation_flows 
    WHERE id = NEW.automation_id 
    AND organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Automation organization mismatch';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER tr_check_enrollment_integrity
BEFORE INSERT OR UPDATE ON public.automation_enrollments
FOR EACH ROW EXECUTE FUNCTION public.check_enrollment_integrity();

-- Prevent using a template from a different organization in automation steps
CREATE OR REPLACE FUNCTION public.check_step_template_integrity()
RETURNS TRIGGER AS $$
DECLARE
  step_org_id uuid;
BEGIN
  SELECT organization_id INTO step_org_id 
  FROM public.automation_flows 
  WHERE id = NEW.automation_id;

  IF NEW.template_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.message_templates 
      WHERE id = NEW.template_id 
      AND organization_id = step_org_id
    ) THEN
      RAISE EXCEPTION 'Template organization mismatch';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER tr_check_step_template_integrity
BEFORE INSERT OR UPDATE ON public.automation_steps
FOR EACH ROW EXECUTE FUNCTION public.check_step_template_integrity();

-- 3. Additional Indexes for performance and safety
CREATE INDEX IF NOT EXISTS automation_enrollments_lead_org_idx ON public.automation_enrollments (organization_id, lead_id);
CREATE INDEX IF NOT EXISTS automation_executions_org_step_idx ON public.automation_executions (organization_id, step_id);
CREATE INDEX IF NOT EXISTS message_templates_org_name_idx ON public.message_templates (organization_id, name);

GRANT ALL ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;
GRANT ALL ON public.automation_flows TO authenticated;
GRANT ALL ON public.automation_flows TO service_role;
GRANT ALL ON public.automation_steps TO authenticated;
GRANT ALL ON public.automation_steps TO service_role;
GRANT ALL ON public.automation_enrollments TO authenticated;
GRANT ALL ON public.automation_enrollments TO service_role;
GRANT ALL ON public.automation_executions TO authenticated;
GRANT ALL ON public.automation_executions TO service_role;
GRANT ALL ON public.scheduled_actions TO authenticated;
GRANT ALL ON public.scheduled_actions TO service_role;
