-- 1. Organizations: camada de configuração por workspace
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS workspace_type text NOT NULL DEFAULT 'agency',
  ADD COLUMN IF NOT EXISTS is_veazzy_client boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS segment text,
  ADD COLUMN IF NOT EXISTS veazzy_access_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS veazzy_access_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS veazzy_notes text,
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

DO $$ BEGIN
  ALTER TABLE public.organizations
    ADD CONSTRAINT organizations_workspace_type_check CHECK (workspace_type IN ('agency','business'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_organizations_workspace_type ON public.organizations (workspace_type);
CREATE INDEX IF NOT EXISTS idx_organizations_veazzy ON public.organizations (is_veazzy_client);

-- 2. Clientes Veazzy (somente administração da plataforma)
CREATE TABLE IF NOT EXISTS public.veazzy_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  contact_name text,
  email text,
  phone text,
  segment text,
  access_type text NOT NULL DEFAULT 'official',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','expired','cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.veazzy_clients TO authenticated;
GRANT ALL ON public.veazzy_clients TO service_role;
ALTER TABLE public.veazzy_clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admins manage veazzy clients"
  ON public.veazzy_clients FOR ALL TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE INDEX IF NOT EXISTS idx_veazzy_clients_org ON public.veazzy_clients (organization_id);
CREATE INDEX IF NOT EXISTS idx_veazzy_clients_status ON public.veazzy_clients (status);

CREATE TRIGGER update_veazzy_clients_updated_at
  BEFORE UPDATE ON public.veazzy_clients
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Produtos e serviços por workspace
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'service' CHECK (kind IN ('product','service')),
  category text,
  code text,
  price numeric(14,2),
  cost numeric(14,2),
  description text,
  image_url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members manage products"
  ON public.products FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE INDEX IF NOT EXISTS idx_products_org ON public.products (organization_id);

CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Campos personalizados do CRM
CREATE TABLE IF NOT EXISTS public.crm_custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'text'
    CHECK (type IN ('text','long_text','number','currency','date','datetime','phone','email','url','select','multi_select','checkbox')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  position integer NOT NULL DEFAULT 0,
  required boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_custom_fields TO authenticated;
GRANT ALL ON public.crm_custom_fields TO service_role;
ALTER TABLE public.crm_custom_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members manage crm fields"
  ON public.crm_custom_fields FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE INDEX IF NOT EXISTS idx_crm_custom_fields_org ON public.crm_custom_fields (organization_id, position);

CREATE TRIGGER update_crm_custom_fields_updated_at
  BEFORE UPDATE ON public.crm_custom_fields
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.crm_field_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  field_id uuid NOT NULL REFERENCES public.crm_custom_fields(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  value jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (field_id, lead_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_field_values TO authenticated;
GRANT ALL ON public.crm_field_values TO service_role;
ALTER TABLE public.crm_field_values ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Workspace members manage crm field values"
  ON public.crm_field_values FOR ALL TO authenticated
  USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());

CREATE INDEX IF NOT EXISTS idx_crm_field_values_lead ON public.crm_field_values (lead_id);

CREATE TRIGGER update_crm_field_values_updated_at
  BEFORE UPDATE ON public.crm_field_values
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();