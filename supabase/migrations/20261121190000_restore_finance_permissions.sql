-- Alinha o acesso às tabelas financeiras recriadas em 20260821203600 ao padrão
-- das demais tabelas do financeiro (financial_accounts, finance_payments,
-- cost_centers): leitura exige finance.view e escrita exige finance.edit.
-- Donos e administradores do workspace sempre passam (ver has_permission).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['finance_entries','finance_categories','finance_goals'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'org members manage ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_select', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_write', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (organization_id = public.current_org_id() AND public.has_permission(%L, organization_id))',
      t || '_select', t, 'finance.view');
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (organization_id = public.current_org_id() AND public.has_permission(%L, organization_id)) WITH CHECK (organization_id = public.current_org_id() AND public.has_permission(%L, organization_id))',
      t || '_write', t, 'finance.edit', 'finance.edit');
  END LOOP;
END $$;
