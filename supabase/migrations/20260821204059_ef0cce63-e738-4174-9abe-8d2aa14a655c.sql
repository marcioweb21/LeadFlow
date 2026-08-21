-- Create message_templates table for reusable automation messages
CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('whatsapp', 'email', 'sms')),
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'audio', 'image', 'video', 'file', 'link')),
  content text,
  media_url text,
  variables jsonb DEFAULT '[]'::jsonb, -- Catalog of available variables for this template
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index for organization and active status
CREATE INDEX message_templates_org_idx ON public.message_templates (organization_id, is_active);
CREATE INDEX message_templates_channel_idx ON public.message_templates (channel);

-- Enable RLS
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;

CREATE POLICY "org members manage templates" ON public.message_templates
  FOR ALL TO authenticated
  USING (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (organization_id = (SELECT organization_id FROM public.profiles WHERE id = auth.uid()));

-- Add updated_at trigger
CREATE TRIGGER touch_message_templates 
  BEFORE UPDATE ON public.message_templates 
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Add template_id to automation_steps to link steps to specific messages
ALTER TABLE public.automation_steps 
ADD COLUMN template_id uuid REFERENCES public.message_templates(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX automation_steps_template_idx ON public.automation_steps (template_id);

COMMENT ON TABLE public.message_templates IS 'Catalog of reusable message templates for automations and manual messaging.';
COMMENT ON COLUMN public.message_templates.variables IS 'List of dynamic variables like {{nome}}, {{telefone}} used in the content.';