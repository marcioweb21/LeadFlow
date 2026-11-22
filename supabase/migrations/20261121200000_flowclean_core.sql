-- =====================================================================
-- FlowClean — produto independente de gestão para empresas de
-- higienização de estofados, na mesma plataforma do LeadFlow.
--
-- Princípios:
--  * Migração ADITIVA: nenhuma tabela, policy ou função do LeadFlow é
--    alterada. Todas as tabelas novas usam o prefixo `fc_`.
--  * Os dados do FlowClean ficam separados dos dados do LeadFlow
--    (clientes, serviços e agenda próprios), ligados apenas pela
--    organização (tenant) e pelo usuário autenticado.
--  * Acesso exclusivamente pelo backend: RLS habilitado SEM policies para
--    anon/authenticated (nega tudo pela Data API). As server functions
--    resolvem organização, papel e escopo do usuário e só então consultam
--    com a chave de serviço. Isso garante que um higienizador não consiga
--    ler valores, outros profissionais ou configurações chamando a API
--    diretamente.
--  * Higienizadores NÃO viram membros do workspace do LeadFlow, portanto
--    não herdam nenhuma policy de leitura do CRM.
-- =====================================================================

-- ---------- Membros e papéis do FlowClean ----------
CREATE TABLE IF NOT EXISTS public.fc_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('admin', 'manager', 'cleaner')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);
-- Um usuário opera um único FlowClean ativo por vez (mesma regra do LeadFlow).
CREATE UNIQUE INDEX IF NOT EXISTS fc_members_one_active_per_user
  ON public.fc_members (user_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS fc_members_org_idx ON public.fc_members (organization_id);

-- ---------- Higienizadores ----------
CREATE TABLE IF NOT EXISTS public.fc_cleaners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid,
  full_name text NOT NULL CHECK (length(trim(full_name)) >= 2),
  phone text,
  email text,
  photo_path text,
  birth_date date,
  address text,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS fc_cleaners_org_user_uniq
  ON public.fc_cleaners (organization_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS fc_cleaners_org_idx ON public.fc_cleaners (organization_id, status);

-- ---------- Clientes do FlowClean (separados dos clientes do LeadFlow) ----------
CREATE TABLE IF NOT EXISTS public.fc_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  phone text,
  email text,
  address text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_customers_org_idx ON public.fc_customers (organization_id, name);

-- ---------- Tipos de serviço (editáveis nas configurações) ----------
CREATE TABLE IF NOT EXISTS public.fc_service_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_service_types_org_idx ON public.fc_service_types (organization_id, position);

-- ---------- Serviços (atendimentos) ----------
CREATE TABLE IF NOT EXISTS public.fc_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.fc_customers(id) ON DELETE RESTRICT,
  service_type_id uuid REFERENCES public.fc_service_types(id) ON DELETE SET NULL,
  service_type_name text NOT NULL,
  description text,
  customer_phone text,
  address text NOT NULL,
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz NOT NULL,
  price numeric(14, 2) CHECK (price IS NULL OR price >= 0),
  cleaner_id uuid REFERENCES public.fc_cleaners(id) ON DELETE SET NULL,
  -- 'overdue' NÃO é armazenado: é derivado (horário previsto passou sem conclusão).
  status text NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started', 'in_progress', 'postponed', 'finished')),
  -- Adiado sem nova data definida: não entra em atraso até ser reagendado.
  postponed_without_date boolean NOT NULL DEFAULT false,
  internal_notes text,
  started_at timestamptz,
  finished_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (scheduled_end > scheduled_start)
);
CREATE INDEX IF NOT EXISTS fc_services_org_start_idx ON public.fc_services (organization_id, scheduled_start);
CREATE INDEX IF NOT EXISTS fc_services_cleaner_idx ON public.fc_services (cleaner_id, scheduled_start);
CREATE INDEX IF NOT EXISTS fc_services_customer_idx ON public.fc_services (customer_id);

-- ---------- Fotos do serviço ----------
CREATE TABLE IF NOT EXISTS public.fc_service_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.fc_services(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'before' CHECK (kind IN ('before', 'after')),
  storage_path text NOT NULL UNIQUE,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_service_photos_service_idx ON public.fc_service_photos (service_id, created_at);

-- ---------- Observações (administrador e higienizador) ----------
CREATE TABLE IF NOT EXISTS public.fc_service_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.fc_services(id) ON DELETE CASCADE,
  author_id uuid,
  author_role text NOT NULL CHECK (author_role IN ('admin', 'manager', 'cleaner')),
  body text NOT NULL CHECK (length(trim(body)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_service_notes_service_idx ON public.fc_service_notes (service_id, created_at);

-- ---------- Histórico (status, datas, responsável, execução) ----------
CREATE TABLE IF NOT EXISTS public.fc_service_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.fc_services(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'created', 'status_changed', 'rescheduled', 'cleaner_changed',
    'checklist_item', 'photo_added', 'photo_removed', 'note_added', 'updated'
  )),
  from_value text,
  to_value text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_service_events_service_idx ON public.fc_service_events (service_id, created_at);

-- ---------- Checklist padrão (modelo da empresa) ----------
CREATE TABLE IF NOT EXISTS public.fc_checklist_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) >= 2),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_checklist_stages_org_idx ON public.fc_checklist_stages (organization_id, position);

CREATE TABLE IF NOT EXISTS public.fc_checklist_template_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  stage_id uuid NOT NULL REFERENCES public.fc_checklist_stages(id) ON DELETE CASCADE,
  label text NOT NULL CHECK (length(trim(label)) >= 2),
  required boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_checklist_template_items_stage_idx ON public.fc_checklist_template_items (stage_id, position);

-- ---------- Checklist do serviço: CÓPIA independente do modelo ----------
-- Nome da etapa e texto da tarefa são copiados (sem FK para o modelo), então
-- editar ou excluir o modelo nunca altera checklists já gerados.
CREATE TABLE IF NOT EXISTS public.fc_service_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.fc_services(id) ON DELETE CASCADE,
  stage_name text NOT NULL,
  stage_position integer NOT NULL DEFAULT 0,
  label text NOT NULL,
  required boolean NOT NULL DEFAULT true,
  position integer NOT NULL DEFAULT 0,
  done boolean NOT NULL DEFAULT false,
  done_at timestamptz,
  done_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_service_checklist_items_service_idx
  ON public.fc_service_checklist_items (service_id, stage_position, position);

-- ---------- updated_at ----------
CREATE OR REPLACE FUNCTION public.fc_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fc_touch_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS fc_members_touch ON public.fc_members;
CREATE TRIGGER fc_members_touch BEFORE UPDATE ON public.fc_members
  FOR EACH ROW EXECUTE FUNCTION public.fc_touch_updated_at();
DROP TRIGGER IF EXISTS fc_cleaners_touch ON public.fc_cleaners;
CREATE TRIGGER fc_cleaners_touch BEFORE UPDATE ON public.fc_cleaners
  FOR EACH ROW EXECUTE FUNCTION public.fc_touch_updated_at();
DROP TRIGGER IF EXISTS fc_customers_touch ON public.fc_customers;
CREATE TRIGGER fc_customers_touch BEFORE UPDATE ON public.fc_customers
  FOR EACH ROW EXECUTE FUNCTION public.fc_touch_updated_at();
DROP TRIGGER IF EXISTS fc_services_touch ON public.fc_services;
CREATE TRIGGER fc_services_touch BEFORE UPDATE ON public.fc_services
  FOR EACH ROW EXECUTE FUNCTION public.fc_touch_updated_at();

-- ---------- Integridade entre tenants ----------
-- Garante que cliente, tipo e higienizador do serviço pertencem à mesma organização.
CREATE OR REPLACE FUNCTION public.fc_check_service_tenant()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.fc_customers c WHERE c.id = NEW.customer_id AND c.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Cliente não pertence a esta empresa';
  END IF;
  IF NEW.cleaner_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fc_cleaners h WHERE h.id = NEW.cleaner_id AND h.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Higienizador não pertence a esta empresa';
  END IF;
  IF NEW.service_type_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.fc_service_types t WHERE t.id = NEW.service_type_id AND t.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Tipo de serviço não pertence a esta empresa';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.fc_check_service_tenant() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS fc_services_tenant ON public.fc_services;
CREATE TRIGGER fc_services_tenant BEFORE INSERT OR UPDATE ON public.fc_services
  FOR EACH ROW EXECUTE FUNCTION public.fc_check_service_tenant();

-- ---------- RLS: nega tudo pela Data API; acesso só via backend ----------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'fc_members', 'fc_cleaners', 'fc_customers', 'fc_service_types', 'fc_services',
    'fc_service_photos', 'fc_service_notes', 'fc_service_events',
    'fc_checklist_stages', 'fc_checklist_template_items', 'fc_service_checklist_items'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- ---------- Storage: bucket privado para fotos e avatares ----------
-- Sem policies para anon/authenticated: leitura por URL assinada e envio por
-- URL de upload assinada, ambas emitidas pelo backend após checar permissão.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'flowclean-media', 'flowclean-media', false, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO NOTHING;
