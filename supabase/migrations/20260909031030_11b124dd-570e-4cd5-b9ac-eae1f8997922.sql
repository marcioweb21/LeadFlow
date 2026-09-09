
-- 1. Campos personalizados (reutilizáveis entre as listas de um mesmo cliente)
CREATE TABLE IF NOT EXISTS public.client_custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'text',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_custom_fields TO authenticated;
GRANT ALL ON public.client_custom_fields TO service_role;
ALTER TABLE public.client_custom_fields ENABLE ROW LEVEL SECURITY;

CREATE POLICY "custom_fields_read" ON public.client_custom_fields
  FOR SELECT TO authenticated USING (organization_id = public.current_org_id());
CREATE POLICY "custom_fields_insert" ON public.client_custom_fields
  FOR INSERT TO authenticated WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "custom_fields_update" ON public.client_custom_fields
  FOR UPDATE TO authenticated USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "custom_fields_delete" ON public.client_custom_fields
  FOR DELETE TO authenticated
  USING (organization_id = public.current_org_id() AND public.can_hard_delete(organization_id));

CREATE INDEX IF NOT EXISTS client_custom_fields_client_idx ON public.client_custom_fields (client_id);

-- 2. Colunas configuradas por lista
CREATE TABLE IF NOT EXISTS public.client_list_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  pipeline_id uuid NOT NULL REFERENCES public.client_pipelines(id) ON DELETE CASCADE,
  field_key text,
  custom_field_id uuid REFERENCES public.client_custom_fields(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  visible boolean NOT NULL DEFAULT true,
  width integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT client_list_columns_source_chk CHECK (num_nonnulls(field_key, custom_field_id) = 1)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_list_columns TO authenticated;
GRANT ALL ON public.client_list_columns TO service_role;
ALTER TABLE public.client_list_columns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "list_columns_read" ON public.client_list_columns
  FOR SELECT TO authenticated USING (organization_id = public.current_org_id());
CREATE POLICY "list_columns_insert" ON public.client_list_columns
  FOR INSERT TO authenticated WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "list_columns_update" ON public.client_list_columns
  FOR UPDATE TO authenticated USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "list_columns_delete" ON public.client_list_columns
  FOR DELETE TO authenticated USING (organization_id = public.current_org_id());

CREATE UNIQUE INDEX IF NOT EXISTS client_list_columns_builtin_uq
  ON public.client_list_columns (pipeline_id, field_key) WHERE field_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS client_list_columns_custom_uq
  ON public.client_list_columns (pipeline_id, custom_field_id) WHERE custom_field_id IS NOT NULL;

-- 3. Valores dos campos personalizados por tarefa
CREATE TABLE IF NOT EXISTS public.client_task_field_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.client_tasks(id) ON DELETE CASCADE,
  custom_field_id uuid NOT NULL REFERENCES public.client_custom_fields(id) ON DELETE CASCADE,
  value jsonb,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, custom_field_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_task_field_values TO authenticated;
GRANT ALL ON public.client_task_field_values TO service_role;
ALTER TABLE public.client_task_field_values ENABLE ROW LEVEL SECURITY;

CREATE POLICY "task_field_values_read" ON public.client_task_field_values
  FOR SELECT TO authenticated USING (organization_id = public.current_org_id());
CREATE POLICY "task_field_values_insert" ON public.client_task_field_values
  FOR INSERT TO authenticated WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "task_field_values_update" ON public.client_task_field_values
  FOR UPDATE TO authenticated USING (organization_id = public.current_org_id())
  WITH CHECK (organization_id = public.current_org_id());
CREATE POLICY "task_field_values_delete" ON public.client_task_field_values
  FOR DELETE TO authenticated USING (organization_id = public.current_org_id());

CREATE INDEX IF NOT EXISTS client_task_field_values_task_idx ON public.client_task_field_values (task_id);

-- 4. Triggers de updated_at
CREATE TRIGGER update_client_custom_fields_updated_at BEFORE UPDATE ON public.client_custom_fields
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_client_list_columns_updated_at BEFORE UPDATE ON public.client_list_columns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_client_task_field_values_updated_at BEFORE UPDATE ON public.client_task_field_values
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
