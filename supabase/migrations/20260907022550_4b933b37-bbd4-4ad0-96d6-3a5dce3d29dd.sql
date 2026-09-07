-- ============ PLANOS ============
ALTER TABLE public.plans
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS billing_interval text NOT NULL DEFAULT 'month',
  ADD COLUMN IF NOT EXISTS billing_interval_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS display_order integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS features jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.plans DROP CONSTRAINT IF EXISTS plans_billing_interval_check;
ALTER TABLE public.plans ADD CONSTRAINT plans_billing_interval_check
  CHECK (billing_interval IN ('month','quarter','year'));

CREATE UNIQUE INDEX IF NOT EXISTS plans_slug_key ON public.plans (slug) WHERE slug IS NOT NULL;

INSERT INTO public.plans (name, slug, description, price, billing_cycle, billing_interval, billing_interval_count, active, display_order, status)
VALUES
  ('Lead Flow Mensal','leadflow-mensal','Assinatura mensal do Lead Flow',197.00,'monthly','month',1,true,1,'active'),
  ('Lead Flow Trimestral','leadflow-trimestral','Assinatura trimestral do Lead Flow',537.00,'quarterly','quarter',1,true,2,'active'),
  ('Lead Flow Anual','leadflow-anual','Assinatura anual do Lead Flow',1970.00,'yearly','year',1,true,3,'active')
ON CONFLICT DO NOTHING;

-- ============ ASSINATURAS ============
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'asaas',
  ADD COLUMN IF NOT EXISTS provider_customer_id text,
  ADD COLUMN IF NOT EXISTS provider_subscription_id text,
  ADD COLUMN IF NOT EXISTS billing_interval text NOT NULL DEFAULT 'month',
  ADD COLUMN IF NOT EXISTS next_billing_date date,
  ADD COLUMN IF NOT EXISTS grace_period_until timestamptz;

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_status_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_status_check
  CHECK (status IN ('trial','trialing','active','past_due','grace_period','suspended','canceled','expired'));

ALTER TABLE public.subscriptions DROP CONSTRAINT IF EXISTS subscriptions_billing_interval_check;
ALTER TABLE public.subscriptions ADD CONSTRAINT subscriptions_billing_interval_check
  CHECK (billing_interval IN ('month','quarter','year'));

-- ============ SITUAÇÃO OPERACIONAL DO WORKSPACE ============
ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_status_check;
ALTER TABLE public.organizations ADD CONSTRAINT organizations_status_check
  CHECK (status IN ('active','restricted','suspended','canceled','archived'));

-- ============ PAGAMENTOS ============
CREATE TABLE IF NOT EXISTS public.billing_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  provider text NOT NULL DEFAULT 'asaas',
  provider_payment_id text,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','confirmed','received','overdue','refunded','canceled','failed')),
  payment_method text NOT NULL DEFAULT 'other'
    CHECK (payment_method IN ('credit_card','pix','boleto','other')),
  due_date date,
  paid_at timestamptz,
  overdue_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.billing_payments TO authenticated;
GRANT ALL ON public.billing_payments TO service_role;
ALTER TABLE public.billing_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plataforma gerencia pagamentos" ON public.billing_payments
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY "Workspace ve seus pagamentos" ON public.billing_payments
  FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE INDEX IF NOT EXISTS billing_payments_org_idx ON public.billing_payments (organization_id, due_date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS billing_payments_provider_key
  ON public.billing_payments (provider, provider_payment_id) WHERE provider_payment_id IS NOT NULL;
CREATE TRIGGER billing_payments_updated BEFORE UPDATE ON public.billing_payments
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ EVENTOS DO GATEWAY (idempotência) ============
CREATE TABLE IF NOT EXISTS public.billing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'asaas',
  event_id text NOT NULL,
  event_type text NOT NULL,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  payment_id uuid REFERENCES public.billing_payments(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  processed boolean NOT NULL DEFAULT false,
  processed_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_events_event_id_key UNIQUE (provider, event_id)
);
GRANT SELECT ON public.billing_events TO authenticated;
GRANT ALL ON public.billing_events TO service_role;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plataforma gerencia eventos de cobranca" ON public.billing_events
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- ============ CONFIGURAÇÕES DE COBRANÇA ============
CREATE TABLE IF NOT EXISTS public.billing_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  provider text NOT NULL DEFAULT 'asaas',
  provider_connected boolean NOT NULL DEFAULT false,
  grace_period_days integer NOT NULL DEFAULT 7 CHECK (grace_period_days >= 0),
  suspend_after_days integer NOT NULL DEFAULT 30 CHECK (suspend_after_days >= 0),
  allow_read_when_restricted boolean NOT NULL DEFAULT true,
  allow_write_when_restricted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.billing_settings TO authenticated;
GRANT ALL ON public.billing_settings TO service_role;
ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plataforma gerencia configuracoes de cobranca" ON public.billing_settings
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE TRIGGER billing_settings_updated BEFORE UPDATE ON public.billing_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
INSERT INTO public.billing_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

-- ============ AUDITORIA ADMINISTRATIVA DE COBRANÇA ============
CREATE TABLE IF NOT EXISTS public.billing_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource text NOT NULL,
  resource_id uuid,
  data_before jsonb,
  data_after jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.billing_audit_log TO authenticated;
GRANT ALL ON public.billing_audit_log TO service_role;
ALTER TABLE public.billing_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plataforma gerencia auditoria de cobranca" ON public.billing_audit_log
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- ============ BLOQUEIO OPERACIONAL POR INADIMPLÊNCIA ============
CREATE OR REPLACE FUNCTION public.workspace_can_operate(_org_id uuid DEFAULT public.current_org_id())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT o.status = 'active' FROM public.organizations o WHERE o.id = _org_id),
    false
  )
$$;
REVOKE EXECUTE ON FUNCTION public.workspace_can_operate(uuid) FROM anon;

CREATE POLICY "Bloqueio operacional leads" ON public.leads
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (true) WITH CHECK (public.workspace_can_operate(organization_id));

CREATE POLICY "Bloqueio operacional automacoes" ON public.automation_flows
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (true) WITH CHECK (public.workspace_can_operate(organization_id));