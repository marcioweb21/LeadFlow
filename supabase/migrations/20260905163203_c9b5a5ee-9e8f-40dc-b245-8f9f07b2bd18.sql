-- ===== 1. Configurações do workspace =====
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS legal_name text,
  ADD COLUMN IF NOT EXISTS document text,
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'BRL',
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'America/Sao_Paulo',
  ADD COLUMN IF NOT EXISTS date_format text NOT NULL DEFAULT 'dd/MM/yyyy',
  ADD COLUMN IF NOT EXISTS fiscal_month_start_day smallint NOT NULL DEFAULT 1;

-- ===== 2. Permissões =====
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role app_role NOT NULL,
  permission text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, permission)
);
GRANT SELECT ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Autenticados leem permissões" ON public.role_permissions FOR SELECT TO authenticated USING (true);

INSERT INTO public.role_permissions (role, permission)
SELECT r::app_role, p FROM (VALUES
  ('admin','*'),('ceo','*'),
  ('manager','management.view'),('manager','clients.view'),('manager','clients.create'),('manager','clients.edit'),
  ('manager','contracts.view'),('manager','contracts.create'),('manager','contracts.edit'),
  ('manager','people.view'),('manager','people.create'),('manager','people.edit'),('manager','people.view_salary'),
  ('manager','finance.view'),('manager','finance.create'),('manager','finance.edit'),('manager','finance.approve'),
  ('closer','clients.view'),('closer','contracts.view'),('closer','management.view'),
  ('sdr','clients.view'),
  ('viewer','clients.view'),('viewer','contracts.view'),('viewer','management.view'),('viewer','finance.view'),('viewer','people.view')
) AS t(r,p)
ON CONFLICT (role, permission) DO NOTHING;

CREATE OR REPLACE FUNCTION public.has_permission(_permission text, _org_id uuid DEFAULT public.current_org_id())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _org_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.organization_id = _org_id AND m.user_id = auth.uid()
        AND m.status = 'active' AND m.role IN ('owner','admin')
    )
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.role_permissions rp ON rp.role = ur.role
      WHERE ur.user_id = auth.uid() AND ur.organization_id = _org_id
        AND (rp.permission = _permission OR rp.permission = '*')
    )
  )
$$;
REVOKE ALL ON FUNCTION public.has_permission(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(text, uuid) TO authenticated, service_role;

-- ===== 3. Catálogo de serviços =====
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  type text NOT NULL DEFAULT 'recurring' CHECK (type IN ('recurring','one_off','project')),
  default_price numeric(14,2),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_services_org ON public.services(organization_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "services_select" ON public.services FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('clients.view', organization_id));
CREATE POLICY "services_write" ON public.services FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('contracts.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('contracts.edit', organization_id));
CREATE TRIGGER trg_services_updated BEFORE UPDATE ON public.services FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== 4. Contratos =====
CREATE TABLE IF NOT EXISTS public.contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  contract_number text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','ended','cancelled','delinquent')),
  start_date date NOT NULL DEFAULT current_date,
  end_date date,
  billing_type text NOT NULL DEFAULT 'monthly' CHECK (billing_type IN ('monthly','quarterly','semiannual','annual','one_off')),
  amount numeric(14,2) NOT NULL DEFAULT 0,
  billing_day smallint NOT NULL DEFAULT 5 CHECK (billing_day BETWEEN 1 AND 28),
  payment_method text,
  is_recurring boolean NOT NULL DEFAULT true,
  notes text,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, contract_number)
);
CREATE INDEX IF NOT EXISTS idx_contracts_org ON public.contracts(organization_id);
CREATE INDEX IF NOT EXISTS idx_contracts_client ON public.contracts(client_id);
CREATE INDEX IF NOT EXISTS idx_contracts_status ON public.contracts(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_contracts_end ON public.contracts(organization_id, end_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contracts TO authenticated;
GRANT ALL ON public.contracts TO service_role;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "contracts_select" ON public.contracts FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('contracts.view', organization_id));
CREATE POLICY "contracts_write" ON public.contracts FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('contracts.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('contracts.edit', organization_id));
CREATE TRIGGER trg_contracts_updated BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_contract_integrity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.clients c WHERE c.id = NEW.client_id AND c.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Cliente pertence a outro workspace';
  END IF;
  IF NEW.service_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.services s WHERE s.id = NEW.service_id AND s.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Serviço pertence a outro workspace';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_contracts_integrity BEFORE INSERT OR UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.check_contract_integrity();

-- ===== 5. Centros de custo =====
CREATE TABLE IF NOT EXISTS public.cost_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);
CREATE INDEX IF NOT EXISTS idx_cost_centers_org ON public.cost_centers(organization_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cost_centers TO authenticated;
GRANT ALL ON public.cost_centers TO service_role;
ALTER TABLE public.cost_centers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cost_centers_select" ON public.cost_centers FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.view', organization_id));
CREATE POLICY "cost_centers_write" ON public.cost_centers FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('finance.edit', organization_id));
CREATE TRIGGER trg_cost_centers_updated BEFORE UPDATE ON public.cost_centers FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== 6. Ligações no financeiro existente =====
ALTER TABLE public.finance_entries
  ADD COLUMN IF NOT EXISTS contract_id uuid REFERENCES public.contracts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cost_center_id uuid REFERENCES public.cost_centers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_finance_entries_contract ON public.finance_entries(contract_id);
CREATE INDEX IF NOT EXISTS idx_finance_entries_org_due ON public.finance_entries(organization_id, due_date);
CREATE INDEX IF NOT EXISTS idx_finance_entries_org_status ON public.finance_entries(organization_id, status);

-- ===== 7. Pessoas =====
CREATE TABLE IF NOT EXISTS public.people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text,
  phone text,
  role text,
  department text,
  employment_type text NOT NULL DEFAULT 'clt' CHECK (employment_type IN ('clt','pj','freelancer','intern','partner')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive','terminated')),
  birth_date date,
  admission_date date,
  termination_date date,
  manager_id uuid REFERENCES public.people(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_people_org ON public.people(organization_id);
CREATE INDEX IF NOT EXISTS idx_people_org_status ON public.people(organization_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.people TO authenticated;
GRANT ALL ON public.people TO service_role;
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;
CREATE POLICY "people_select" ON public.people FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('people.view', organization_id));
CREATE POLICY "people_write" ON public.people FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('people.edit', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('people.edit', organization_id));
CREATE TRIGGER trg_people_updated BEFORE UPDATE ON public.people FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.people_compensation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  salary numeric(14,2) NOT NULL DEFAULT 0,
  commission numeric(14,2) NOT NULL DEFAULT 0,
  benefits numeric(14,2) NOT NULL DEFAULT 0,
  effective_from date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (person_id, effective_from)
);
CREATE INDEX IF NOT EXISTS idx_people_comp_org ON public.people_compensation(organization_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.people_compensation TO authenticated;
GRANT ALL ON public.people_compensation TO service_role;
ALTER TABLE public.people_compensation ENABLE ROW LEVEL SECURITY;
CREATE POLICY "people_comp_select" ON public.people_compensation FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('people.view_salary', organization_id));
CREATE POLICY "people_comp_write" ON public.people_compensation FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('people.view_salary', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('people.view_salary', organization_id));
CREATE TRIGGER trg_people_comp_updated BEFORE UPDATE ON public.people_compensation FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== 8. Auditoria / timeline =====
CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  event_type text NOT NULL,
  description text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_org_created ON public.audit_events(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity ON public.audit_events(organization_id, entity_type, entity_id);
GRANT SELECT ON public.audit_events TO authenticated;
GRANT ALL ON public.audit_events TO service_role;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit_events_select" ON public.audit_events FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id());

-- ===== 9. SOS =====
CREATE TABLE IF NOT EXISTS public.sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  severity text NOT NULL DEFAULT 'high' CHECK (severity IN ('critical','high','medium','low')),
  title text NOT NULL,
  description text,
  entity_type text,
  entity_id uuid,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','seen','in_progress','resolved','ignored')),
  recommended_action text,
  dedupe_key text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, dedupe_key)
);
CREATE INDEX IF NOT EXISTS idx_sos_org_status ON public.sos_alerts(organization_id, status);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sos_alerts TO authenticated;
GRANT ALL ON public.sos_alerts TO service_role;
ALTER TABLE public.sos_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sos_select" ON public.sos_alerts FOR SELECT TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('management.view', organization_id));
CREATE POLICY "sos_write" ON public.sos_alerts FOR ALL TO authenticated
  USING (organization_id = public.current_org_id() AND public.has_permission('management.view', organization_id))
  WITH CHECK (organization_id = public.current_org_id() AND public.has_permission('management.view', organization_id));
CREATE TRIGGER trg_sos_updated BEFORE UPDATE ON public.sos_alerts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== 10. Registro automático de eventos =====
CREATE OR REPLACE FUNCTION public.log_entity_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_desc text;
BEGIN
  IF TG_OP = 'INSERT' THEN v_desc := TG_ARGV[0] || ' criado';
  ELSIF TG_OP = 'UPDATE' THEN v_desc := TG_ARGV[0] || ' atualizado';
  ELSE v_desc := TG_ARGV[0] || ' removido';
  END IF;
  INSERT INTO public.audit_events (organization_id, user_id, entity_type, entity_id, event_type, description)
  VALUES (
    COALESCE(NEW.organization_id, OLD.organization_id),
    auth.uid(),
    TG_ARGV[0],
    COALESCE(NEW.id, OLD.id),
    lower(TG_OP),
    v_desc
  );
  RETURN COALESCE(NEW, OLD);
END; $$;

CREATE TRIGGER trg_contracts_audit AFTER INSERT OR UPDATE OR DELETE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.log_entity_event('contract');
CREATE TRIGGER trg_clients_audit AFTER INSERT OR UPDATE OR DELETE ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.log_entity_event('client');
CREATE TRIGGER trg_finance_audit AFTER INSERT OR UPDATE OR DELETE ON public.finance_entries
  FOR EACH ROW EXECUTE FUNCTION public.log_entity_event('finance_entry');