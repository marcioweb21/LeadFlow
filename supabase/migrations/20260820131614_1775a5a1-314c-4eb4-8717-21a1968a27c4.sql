CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE public.calendars
  ADD COLUMN IF NOT EXISTS subtitle text,
  ADD COLUMN IF NOT EXISTS window_days integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS max_window_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS allow_same_day boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS auto_expand boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS expand_threshold integer NOT NULL DEFAULT 80,
  ADD COLUMN IF NOT EXISTS expand_step integer NOT NULL DEFAULT 1;

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  ADD COLUMN IF NOT EXISTS manage_token text,
  ADD COLUMN IF NOT EXISTS reschedule_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rescheduled_from timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_reason text,
  ADD COLUMN IF NOT EXISTS attended_at timestamptz,
  ADD COLUMN IF NOT EXISTS funnel_id uuid,
  ADD COLUMN IF NOT EXISTS quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source text;

UPDATE public.appointments SET manage_token = encode(extensions.gen_random_bytes(24), 'hex') WHERE manage_token IS NULL;
ALTER TABLE public.appointments ALTER COLUMN manage_token SET DEFAULT encode(extensions.gen_random_bytes(24), 'hex');
CREATE UNIQUE INDEX IF NOT EXISTS appointments_manage_token_key ON public.appointments (manage_token);
CREATE INDEX IF NOT EXISTS appointments_calendar_start_idx ON public.appointments (calendar_id, starts_at);

ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_no_double_booking
  EXCLUDE USING gist (
    calendar_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('scheduled', 'confirmed', 'rescheduled'));

CREATE TABLE IF NOT EXISTS public.appointment_reschedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  appointment_id uuid NOT NULL REFERENCES public.appointments(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  previous_starts_at timestamptz NOT NULL,
  new_starts_at timestamptz NOT NULL,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  changed_by_lead boolean NOT NULL DEFAULT false,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointment_reschedules TO authenticated;
GRANT ALL ON public.appointment_reschedules TO service_role;
ALTER TABLE public.appointment_reschedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage reschedules" ON public.appointment_reschedules
  FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE TABLE IF NOT EXISTS public.appointment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  calendar_id uuid REFERENCES public.calendars(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  session_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.appointment_events TO authenticated;
GRANT ALL ON public.appointment_events TO service_role;
ALTER TABLE public.appointment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members read appointment events" ON public.appointment_events
  FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE INDEX IF NOT EXISTS appointment_events_org_idx ON public.appointment_events (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS appointment_reschedules_appt_idx ON public.appointment_reschedules (appointment_id, created_at DESC);