CREATE TABLE public.form_analytics_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  form_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  event_name text NOT NULL,
  form_name text,
  step_id text,
  step_number integer,
  step_name text,
  segment text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  utm_term text,
  fbclid text,
  landing_page text,
  referrer text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.form_analytics_events TO authenticated;
GRANT ALL ON public.form_analytics_events TO service_role;

ALTER TABLE public.form_analytics_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members read form analytics"
ON public.form_analytics_events FOR SELECT TO authenticated
USING (organization_id = public.current_org_id());

CREATE INDEX idx_fae_form_time ON public.form_analytics_events (form_id, occurred_at DESC);
CREATE INDEX idx_fae_session ON public.form_analytics_events (session_id);
CREATE INDEX idx_fae_lead ON public.form_analytics_events (lead_id);
CREATE INDEX idx_fae_event ON public.form_analytics_events (form_id, event_name, occurred_at DESC);
CREATE UNIQUE INDEX uq_fae_dedupe ON public.form_analytics_events (form_id, session_id, event_name, COALESCE(step_id, ''));

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS first_touch_utm_source text,
  ADD COLUMN IF NOT EXISTS first_touch_utm_medium text,
  ADD COLUMN IF NOT EXISTS first_touch_utm_campaign text,
  ADD COLUMN IF NOT EXISTS first_touch_utm_content text,
  ADD COLUMN IF NOT EXISTS first_touch_utm_term text,
  ADD COLUMN IF NOT EXISTS session_id text;