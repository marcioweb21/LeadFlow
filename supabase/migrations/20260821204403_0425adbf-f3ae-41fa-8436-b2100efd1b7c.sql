-- Fix SECURITY DEFINER functions by setting search_path and restricting execution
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Revoke execute from public/authenticated as these are trigger-only internal functions
REVOKE EXECUTE ON FUNCTION public.check_enrollment_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.check_enrollment_integrity() FROM authenticated;
REVOKE EXECUTE ON FUNCTION public.check_step_template_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.check_step_template_integrity() FROM authenticated;

-- Final integrity check: ensure cascading deletes are properly configured
-- (Already added in migration, but re-verifying conceptually)
-- automation_flows -> organization_id (CASCADE)
-- automation_steps -> automation_id (CASCADE)
-- automation_enrollments -> lead_id/automation_id (CASCADE)
-- automation_executions -> enrollment_id (CASCADE)
