ALTER TABLE public.sos_alerts
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'gestao',
  ADD COLUMN IF NOT EXISTS impact_value numeric(14,2),
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS sos_alerts_dedupe_open_idx
  ON public.sos_alerts (organization_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL AND status = 'open';

ALTER TABLE public.finance_goals
  ADD COLUMN IF NOT EXISTS profit_goal numeric(14,2),
  ADD COLUMN IF NOT EXISTS margin_goal numeric(6,2);

CREATE TABLE IF NOT EXISTS public.intelligence_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  cac_category_ids uuid[] NOT NULL DEFAULT '{}',
  cost_category_ids uuid[] NOT NULL DEFAULT '{}',
  min_margin_pct numeric(6,2) NOT NULL DEFAULT 30,
  max_concentration_pct numeric(6,2) NOT NULL DEFAULT 30,
  critical_churn_pct numeric(6,2) NOT NULL DEFAULT 5,
  critical_delinquency_amount numeric(14,2) NOT NULL DEFAULT 10000,
  contract_warning_days integer NOT NULL DEFAULT 30,
  mrr_drop_alert_pct numeric(6,2) NOT NULL DEFAULT 10,
  expense_growth_alert_pct numeric(6,2) NOT NULL DEFAULT 20,
  ltv_cac_excellent numeric(6,2) NOT NULL DEFAULT 5,
  ltv_cac_healthy numeric(6,2) NOT NULL DEFAULT 3,
  ltv_cac_warning numeric(6,2) NOT NULL DEFAULT 1,
  high_margin_pct numeric(6,2) NOT NULL DEFAULT 50,
  low_margin_pct numeric(6,2) NOT NULL DEFAULT 15,
  alert_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.intelligence_settings TO authenticated;
GRANT ALL ON public.intelligence_settings TO service_role;

ALTER TABLE public.intelligence_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY intelligence_settings_select ON public.intelligence_settings FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.view', organization_id));
CREATE POLICY intelligence_settings_write ON public.intelligence_settings FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id));

CREATE TRIGGER trg_intelligence_settings_updated BEFORE UPDATE ON public.intelligence_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();