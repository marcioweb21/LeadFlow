CREATE TABLE public.quiz_flow_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  label text,
  doc jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX quiz_flow_versions_quiz_version_idx ON public.quiz_flow_versions(quiz_id, version);
CREATE INDEX quiz_flow_versions_quiz_status_idx ON public.quiz_flow_versions(quiz_id, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quiz_flow_versions TO authenticated;
GRANT SELECT ON public.quiz_flow_versions TO anon;
GRANT ALL ON public.quiz_flow_versions TO service_role;

ALTER TABLE public.quiz_flow_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "org members manage flow versions"
ON public.quiz_flow_versions FOR ALL TO authenticated
USING (organization_id = public.current_org_id())
WITH CHECK (organization_id = public.current_org_id());

CREATE POLICY "published flow versions are public"
ON public.quiz_flow_versions FOR SELECT TO anon
USING (status = 'published');

CREATE TRIGGER trg_quiz_flow_versions_updated
BEFORE UPDATE ON public.quiz_flow_versions
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();