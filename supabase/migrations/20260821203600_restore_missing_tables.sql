-- Recria tabelas que existiam no banco hospedado pelo Lovable mas nunca foram
-- salvas em migrações. Reconstruídas a partir dos tipos do app
-- (src/integrations/supabase/types.ts) e do uso no código.
--
-- Colunas acrescentadas por migrações posteriores (ADD COLUMN IF NOT EXISTS)
-- ficam de fora daqui de propósito, para que essas migrações continuem
-- criando as colunas com suas próprias constraints:
--   automation_flows: category, status                  (20260821203611)
--   finance_entries:  contract_id, cost_center_id       (20260905163203)
--                     payment_method, account_id, supplier, paid_amount,
--                     interest, fine, discount, recurrence_group_id,
--                     attachment_url, cancelled_at      (20260905164313)
--   finance_goals:    profit_goal, margin_goal          (20260905165832)
--
-- Tudo é idempotente (IF NOT EXISTS) para não falhar em bancos que já têm as tabelas.

-- ============================== Clientes ==============================
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  owner_id uuid,
  name text NOT NULL,
  company text,
  email text,
  phone text,
  document text,
  notes text,
  status text NOT NULL DEFAULT 'active',
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  end_type text,
  churn_reason text,
  churn_notes text,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_clients_org ON public.clients (organization_id);
CREATE INDEX IF NOT EXISTS idx_clients_org_status ON public.clients (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_clients_lead ON public.clients (lead_id);

CREATE TABLE IF NOT EXISTS public.client_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  billing_type text NOT NULL DEFAULT 'monthly',
  value numeric(14,2),
  status text NOT NULL DEFAULT 'active',
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_client_services_org ON public.client_services (organization_id);
CREATE INDEX IF NOT EXISTS idx_client_services_client ON public.client_services (client_id);

-- ============================== Projetos ==============================
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.client_services(id) ON DELETE SET NULL,
  owner_id uuid,
  created_by uuid,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'active',
  starts_on date,
  due_on date,
  completed_at timestamptz,
  manual_progress integer,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_projects_org ON public.projects (organization_id);
CREATE INDEX IF NOT EXISTS idx_projects_client ON public.projects (client_id);

CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_project_members_org ON public.project_members (organization_id);

-- ============================== Financeiro ==============================
CREATE TABLE IF NOT EXISTS public.finance_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'expense',
  color text NOT NULL DEFAULT '#64748b',
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_finance_categories_org ON public.finance_categories (organization_id);

CREATE TABLE IF NOT EXISTS public.finance_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'expense',
  description text NOT NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  competence_date date NOT NULL DEFAULT current_date,
  due_date date,
  paid_at timestamptz,
  category_id uuid REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  service_id uuid REFERENCES public.client_services(id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  owner_id uuid,
  created_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  is_recurring boolean NOT NULL DEFAULT false,
  recurrence text,
  recurrence_ended_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_finance_entries_org ON public.finance_entries (organization_id);
CREATE INDEX IF NOT EXISTS idx_finance_entries_category ON public.finance_entries (category_id);

CREATE TABLE IF NOT EXISTS public.finance_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  month date NOT NULL,
  revenue_goal numeric(14,2),
  mrr_goal numeric(14,2),
  new_clients_goal integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, month)
);

-- ============================== Automações ==============================
CREATE TABLE IF NOT EXISTS public.automation_flows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'flow',
  scope text NOT NULL DEFAULT 'organization',
  trigger_type text NOT NULL DEFAULT 'manual',
  trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE SET NULL,
  stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  graph jsonb NOT NULL DEFAULT '{}'::jsonb,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  business_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT false,
  stop_on_reply boolean NOT NULL DEFAULT true,
  allow_reentry boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.automation_triggers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  event text NOT NULL DEFAULT 'manual',
  pipeline_id uuid REFERENCES public.pipelines(id) ON DELETE SET NULL,
  stage_id uuid REFERENCES public.pipeline_stages(id) ON DELETE SET NULL,
  delay_seconds integer NOT NULL DEFAULT 0,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_automation_triggers_flow ON public.automation_triggers (flow_id);
CREATE INDEX IF NOT EXISTS idx_automation_triggers_org_event ON public.automation_triggers (organization_id, event);

CREATE TABLE IF NOT EXISTS public.automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active',
  dedupe_key text NOT NULL DEFAULT gen_random_uuid()::text,
  current_node_id text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_action text,
  last_action_at timestamptz,
  started_at timestamptz NOT NULL DEFAULT now(),
  paused_at timestamptz,
  paused_by uuid,
  pause_reason text,
  ended_at timestamptz,
  ended_by uuid,
  end_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flow_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS idx_automation_runs_org_status ON public.automation_runs (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_automation_runs_lead ON public.automation_runs (lead_id);

CREATE TABLE IF NOT EXISTS public.automation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  run_id uuid NOT NULL REFERENCES public.automation_runs(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  node_id text NOT NULL,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  executed_at timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  idempotency_key text NOT NULL UNIQUE,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_automation_jobs_due ON public.automation_jobs (status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_automation_jobs_run ON public.automation_jobs (run_id);

CREATE TABLE IF NOT EXISTS public.automation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  flow_id uuid REFERENCES public.automation_flows(id) ON DELETE CASCADE,
  run_id uuid REFERENCES public.automation_runs(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE CASCADE,
  node_id text,
  action text NOT NULL,
  status text NOT NULL DEFAULT 'info',
  message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_automation_logs_org_created ON public.automation_logs (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_automation_logs_run ON public.automation_logs (run_id);

-- ============================== Formulários ==============================
CREATE TABLE IF NOT EXISTS public.quiz_flow_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quiz_id uuid NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  version integer NOT NULL,
  label text,
  status text NOT NULL DEFAULT 'draft',
  doc jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quiz_id, version)
);
CREATE INDEX IF NOT EXISTS idx_quiz_flow_versions_org ON public.quiz_flow_versions (organization_id);

-- ============================== Notificações ==============================
CREATE TABLE IF NOT EXISTS public.notification_settings (
  user_id uuid PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  in_app_enabled boolean NOT NULL DEFAULT true,
  push_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  quiet_start time NOT NULL DEFAULT '22:00',
  quiet_end time NOT NULL DEFAULT '08:00',
  allow_critical_outside_hours boolean NOT NULL DEFAULT true,
  grouping_enabled boolean NOT NULL DEFAULT true,
  group_window_minutes integer NOT NULL DEFAULT 5,
  min_gap_minutes integer NOT NULL DEFAULT 0,
  max_per_hour integer NOT NULL DEFAULT 20,
  max_per_day integer NOT NULL DEFAULT 100,
  smart_mode boolean NOT NULL DEFAULT true,
  daily_digest boolean NOT NULL DEFAULT false,
  timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  notification_type text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  in_app_enabled boolean NOT NULL DEFAULT true,
  push_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT false,
  cooldown_minutes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, notification_type)
);

CREATE TABLE IF NOT EXISTS public.notification_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  group_key text NOT NULL,
  notification_type text NOT NULL,
  notification_id uuid REFERENCES public.notifications(id) ON DELETE SET NULL,
  count integer NOT NULL DEFAULT 1,
  first_event_at timestamptz NOT NULL DEFAULT now(),
  last_event_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- O código busca "o grupo aberto" de um usuário com maybeSingle(): no máximo um por chave.
CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_groups_open
  ON public.notification_groups (user_id, group_key) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  user_agent text,
  failure_count integer NOT NULL DEFAULT 0,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions (user_id);

-- ============================== updated_at ==============================
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients','client_services','projects','finance_categories','finance_entries','finance_goals',
    'automation_flows','automation_triggers','automation_runs','automation_jobs','quiz_flow_versions',
    'notification_settings','notification_preferences','push_subscriptions'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_' || t || '_updated'
                   AND tgrelid = ('public.' || t)::regclass) THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()',
                     'trg_' || t || '_updated', t);
    END IF;
  END LOOP;
END $$;

-- ============================== Acesso (RLS) ==============================
-- Padrão do projeto: membros enxergam e editam apenas dados do próprio workspace.
-- O financeiro é restringido por permissão em 20261121190000 (has_permission
-- ainda não existe neste ponto do histórico).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients','client_services','projects','project_members','finance_categories','finance_entries',
    'finance_goals','automation_flows','automation_triggers','automation_runs','automation_jobs',
    'automation_logs','quiz_flow_versions'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'org members manage ' || t, t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (organization_id = public.current_org_id()) WITH CHECK (organization_id = public.current_org_id())',
      'org members manage ' || t, t);
  END LOOP;

  -- Dados pessoais de notificação: cada usuário só vê e altera os próprios.
  FOREACH t IN ARRAY ARRAY['notification_settings','notification_preferences','notification_groups','push_subscriptions'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'users manage own ' || t, t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
      'users manage own ' || t, t);
  END LOOP;
END $$;

-- Os logs são escritos pelo servidor; usuários só leem.
DROP POLICY IF EXISTS "org members manage automation_logs" ON public.automation_logs;
DROP POLICY IF EXISTS "org members read automation_logs" ON public.automation_logs;
CREATE POLICY "org members read automation_logs" ON public.automation_logs
  FOR SELECT TO authenticated USING (organization_id = public.current_org_id());
REVOKE INSERT, UPDATE, DELETE ON public.automation_logs FROM authenticated;
