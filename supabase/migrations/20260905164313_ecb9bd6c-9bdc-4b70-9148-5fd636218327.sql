-- 1. Novos campos em finance_entries (aditivo)
ALTER TABLE public.finance_entries
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS account_id uuid,
  ADD COLUMN IF NOT EXISTS supplier text,
  ADD COLUMN IF NOT EXISTS paid_amount numeric(14,2),
  ADD COLUMN IF NOT EXISTS interest numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fine numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS recurrence_group_id uuid,
  ADD COLUMN IF NOT EXISTS attachment_url text,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_finance_entries_org_due ON public.finance_entries (organization_id, due_date);
CREATE INDEX IF NOT EXISTS idx_finance_entries_org_status ON public.finance_entries (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_finance_entries_org_competence ON public.finance_entries (organization_id, competence_date);
CREATE INDEX IF NOT EXISTS idx_finance_entries_contract ON public.finance_entries (contract_id);
CREATE INDEX IF NOT EXISTS idx_finance_entries_client ON public.finance_entries (client_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_entries_recurrence_slot
  ON public.finance_entries (recurrence_group_id, competence_date)
  WHERE recurrence_group_id IS NOT NULL;

-- 2. Contas financeiras
CREATE TABLE IF NOT EXISTS public.financial_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  institution text,
  type text NOT NULL DEFAULT 'checking',
  initial_balance numeric(14,2) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_accounts TO authenticated;
GRANT ALL ON public.financial_accounts TO service_role;
ALTER TABLE public.financial_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY financial_accounts_select ON public.financial_accounts FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.view', organization_id));
CREATE POLICY financial_accounts_write ON public.financial_accounts FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id));
CREATE TRIGGER trg_financial_accounts_updated BEFORE UPDATE ON public.financial_accounts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.finance_entries
  DROP CONSTRAINT IF EXISTS finance_entries_account_id_fkey;
ALTER TABLE public.finance_entries
  ADD CONSTRAINT finance_entries_account_id_fkey FOREIGN KEY (account_id)
  REFERENCES public.financial_accounts(id) ON DELETE SET NULL;

-- 3. Formas de pagamento
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_methods TO authenticated;
GRANT ALL ON public.payment_methods TO service_role;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
CREATE POLICY payment_methods_select ON public.payment_methods FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id());
CREATE POLICY payment_methods_write ON public.payment_methods FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id));
CREATE TRIGGER trg_payment_methods_updated BEFORE UPDATE ON public.payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 4. Histórico de pagamentos (competência x caixa)
CREATE TABLE IF NOT EXISTS public.finance_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  entry_id uuid NOT NULL REFERENCES public.finance_entries(id) ON DELETE CASCADE,
  amount numeric(14,2) NOT NULL,
  interest numeric(14,2) NOT NULL DEFAULT 0,
  fine numeric(14,2) NOT NULL DEFAULT 0,
  discount numeric(14,2) NOT NULL DEFAULT 0,
  paid_at date NOT NULL DEFAULT current_date,
  method text,
  account_id uuid REFERENCES public.financial_accounts(id) ON DELETE SET NULL,
  notes text,
  attachment_url text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_finance_payments_entry ON public.finance_payments (entry_id);
CREATE INDEX IF NOT EXISTS idx_finance_payments_org_date ON public.finance_payments (organization_id, paid_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_payments TO authenticated;
GRANT ALL ON public.finance_payments TO service_role;
ALTER TABLE public.finance_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY finance_payments_select ON public.finance_payments FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.view', organization_id));
CREATE POLICY finance_payments_write ON public.finance_payments FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id));

-- 5. Aplicar pagamento no lançamento + auditoria
CREATE OR REPLACE FUNCTION public.apply_finance_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  entry public.finance_entries%ROWTYPE;
  total_paid numeric(14,2);
BEGIN
  SELECT * INTO entry FROM public.finance_entries WHERE id = COALESCE(NEW.entry_id, OLD.entry_id);
  IF entry.id IS NULL THEN RETURN COALESCE(NEW, OLD); END IF;

  IF entry.organization_id <> COALESCE(NEW.organization_id, OLD.organization_id) THEN
    RAISE EXCEPTION 'Pagamento de outro workspace';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO total_paid
  FROM public.finance_payments WHERE entry_id = entry.id;

  UPDATE public.finance_entries
     SET paid_amount = total_paid,
         paid_at = CASE WHEN total_paid > 0 THEN COALESCE(
                     (SELECT MAX(paid_at)::timestamptz FROM public.finance_payments WHERE entry_id = entry.id),
                     now())
                   ELSE NULL END,
         status = CASE
                    WHEN total_paid >= (entry.amount - entry.discount) THEN 'paid'
                    WHEN total_paid > 0 THEN 'partial'
                    WHEN entry.due_date IS NOT NULL AND entry.due_date < current_date THEN 'overdue'
                    ELSE 'pending'
                  END,
         interest = COALESCE((SELECT SUM(interest) FROM public.finance_payments WHERE entry_id = entry.id), 0),
         fine = COALESCE((SELECT SUM(fine) FROM public.finance_payments WHERE entry_id = entry.id), 0),
         discount = COALESCE((SELECT SUM(discount) FROM public.finance_payments WHERE entry_id = entry.id), entry.discount)
   WHERE id = entry.id;

  INSERT INTO public.audit_events (organization_id, user_id, entity_type, entity_id, event_type, description, metadata)
  VALUES (
    entry.organization_id,
    auth.uid(),
    'finance_payment',
    entry.id,
    TG_OP,
    CASE WHEN TG_OP = 'DELETE' THEN 'Pagamento removido' ELSE 'Pagamento registrado' END,
    jsonb_build_object('amount', COALESCE(NEW.amount, OLD.amount), 'method', COALESCE(NEW.method, OLD.method))
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_finance_payment() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_apply_finance_payment ON public.finance_payments;
CREATE TRIGGER trg_apply_finance_payment
AFTER INSERT OR UPDATE OR DELETE ON public.finance_payments
FOR EACH ROW EXECUTE FUNCTION public.apply_finance_payment();

-- 6. Marcar cobranças vencidas
CREATE OR REPLACE FUNCTION public.mark_overdue_entries(_org_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected integer;
BEGIN
  IF NOT public.is_workspace_member(_org_id) THEN
    RAISE EXCEPTION 'Sem acesso a este workspace';
  END IF;

  UPDATE public.finance_entries
     SET status = 'overdue'
   WHERE organization_id = _org_id
     AND status IN ('pending', 'approved')
     AND due_date IS NOT NULL
     AND due_date < current_date;

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.mark_overdue_entries(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_overdue_entries(uuid) TO authenticated;

-- 7. Auditoria de alteração de valor nos lançamentos
CREATE OR REPLACE FUNCTION public.log_finance_entry_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.amount IS DISTINCT FROM OLD.amount OR NEW.status IS DISTINCT FROM OLD.status) THEN
    INSERT INTO public.audit_events (organization_id, user_id, entity_type, entity_id, event_type, description, metadata)
    VALUES (NEW.organization_id, auth.uid(), 'finance_entry', NEW.id, 'UPDATE', 'Lançamento alterado',
      jsonb_build_object('amount_before', OLD.amount, 'amount_after', NEW.amount,
                         'status_before', OLD.status, 'status_after', NEW.status));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.log_finance_entry_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_log_finance_entry_change ON public.finance_entries;
CREATE TRIGGER trg_log_finance_entry_change
AFTER UPDATE ON public.finance_entries
FOR EACH ROW EXECUTE FUNCTION public.log_finance_entry_change();