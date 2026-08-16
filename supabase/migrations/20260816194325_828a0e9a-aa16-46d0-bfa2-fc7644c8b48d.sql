CREATE TABLE public.finance_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'expense',
  color text NOT NULL DEFAULT '#64748b',
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, kind, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_categories TO authenticated;
GRANT ALL ON public.finance_categories TO service_role;
ALTER TABLE public.finance_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage finance categories" ON public.finance_categories
  FOR ALL TO authenticated USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_finance_categories_updated BEFORE UPDATE ON public.finance_categories FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.finance_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'income',
  description text NOT NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.client_services(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  owner_id uuid,
  amount numeric NOT NULL DEFAULT 0,
  competence_date date NOT NULL DEFAULT (now())::date,
  due_date date,
  paid_at date,
  status text NOT NULL DEFAULT 'pending',
  is_recurring boolean NOT NULL DEFAULT false,
  recurrence text,
  recurrence_ended_at date,
  notes text,
  created_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_finance_entries_org_date ON public.finance_entries (organization_id, competence_date DESC);
CREATE INDEX idx_finance_entries_org_due ON public.finance_entries (organization_id, due_date);
CREATE INDEX idx_finance_entries_client ON public.finance_entries (client_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_entries TO authenticated;
GRANT ALL ON public.finance_entries TO service_role;
ALTER TABLE public.finance_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage finance entries" ON public.finance_entries
  FOR ALL TO authenticated USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_finance_entries_updated BEFORE UPDATE ON public.finance_entries FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.finance_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  month date NOT NULL,
  revenue_goal numeric,
  mrr_goal numeric,
  new_clients_goal integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, month)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_goals TO authenticated;
GRANT ALL ON public.finance_goals TO service_role;
ALTER TABLE public.finance_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "org members manage finance goals" ON public.finance_goals
  FOR ALL TO authenticated USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id());
CREATE TRIGGER trg_finance_goals_updated BEFORE UPDATE ON public.finance_goals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS churn_reason text,
  ADD COLUMN IF NOT EXISTS churn_notes text,
  ADD COLUMN IF NOT EXISTS end_type text;

ALTER TABLE public.client_services
  ADD COLUMN IF NOT EXISTS ended_at timestamptz;

INSERT INTO public.finance_categories (organization_id, name, kind, is_system, color)
SELECT o.id, c.name, c.kind, true, c.color
FROM public.organizations o
CROSS JOIN (VALUES
  ('Serviços recorrentes', 'income', '#0f766e'),
  ('Projetos pontuais', 'income', '#0891b2'),
  ('Outras receitas', 'income', '#64748b'),
  ('Equipe', 'expense', '#b91c1c'),
  ('Software', 'expense', '#7c3aed'),
  ('Marketing', 'expense', '#ea580c'),
  ('Impostos', 'expense', '#334155'),
  ('Prestadores', 'expense', '#0284c7'),
  ('Infraestrutura', 'expense', '#059669'),
  ('Administrativo', 'expense', '#a16207'),
  ('Outros', 'expense', '#64748b')
) AS c(name, kind, color)
ON CONFLICT DO NOTHING;