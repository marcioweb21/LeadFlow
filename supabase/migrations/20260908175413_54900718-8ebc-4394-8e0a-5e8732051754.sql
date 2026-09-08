
-- ESTEIRAS
CREATE TABLE public.client_pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  icon text NOT NULL DEFAULT 'Layers',
  view_mode text NOT NULL DEFAULT 'kanban' CHECK (view_mode IN ('kanban','list')),
  position integer NOT NULL DEFAULT 0,
  archived_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_pipelines TO authenticated;
GRANT ALL ON public.client_pipelines TO service_role;
ALTER TABLE public.client_pipelines ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_pipeline_columns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  pipeline_id uuid NOT NULL REFERENCES public.client_pipelines(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT 'slate',
  position integer NOT NULL DEFAULT 0,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_pipeline_columns TO authenticated;
GRANT ALL ON public.client_pipeline_columns TO service_role;
ALTER TABLE public.client_pipeline_columns ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  pipeline_id uuid NOT NULL REFERENCES public.client_pipelines(id) ON DELETE CASCADE,
  column_id uuid NOT NULL REFERENCES public.client_pipeline_columns(id) ON DELETE CASCADE,
  title text NOT NULL,
  subtitle text,
  description text,
  briefing text,
  references_text text,
  internal_notes text,
  drive_url text,
  assignee_id uuid,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  due_date date,
  labels text[] NOT NULL DEFAULT '{}',
  position integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  archived_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_tasks TO authenticated;
GRANT ALL ON public.client_tasks TO service_role;
ALTER TABLE public.client_tasks ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_task_checklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.client_tasks(id) ON DELETE CASCADE,
  title text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_task_checklist TO authenticated;
GRANT ALL ON public.client_task_checklist TO service_role;
ALTER TABLE public.client_task_checklist ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.client_tasks(id) ON DELETE CASCADE,
  user_id uuid,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_task_comments TO authenticated;
GRANT ALL ON public.client_task_comments TO service_role;
ALTER TABLE public.client_task_comments ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.client_tasks(id) ON DELETE CASCADE,
  name text NOT NULL,
  url text NOT NULL,
  kind text NOT NULL DEFAULT 'link' CHECK (kind IN ('link','drive','file','reference')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_task_attachments TO authenticated;
GRANT ALL ON public.client_task_attachments TO service_role;
ALTER TABLE public.client_task_attachments ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.client_task_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.client_tasks(id) ON DELETE CASCADE,
  user_id uuid,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_task_activity TO authenticated;
GRANT ALL ON public.client_task_activity TO service_role;
ALTER TABLE public.client_task_activity ENABLE ROW LEVEL SECURITY;

-- Índices
CREATE INDEX idx_client_pipelines_client ON public.client_pipelines(client_id, position);
CREATE INDEX idx_client_pipeline_columns_pipeline ON public.client_pipeline_columns(pipeline_id, position);
CREATE INDEX idx_client_tasks_pipeline ON public.client_tasks(pipeline_id, column_id, position);
CREATE INDEX idx_client_tasks_client ON public.client_tasks(client_id);
CREATE INDEX idx_client_task_checklist_task ON public.client_task_checklist(task_id, position);
CREATE INDEX idx_client_task_comments_task ON public.client_task_comments(task_id, created_at);
CREATE INDEX idx_client_task_attachments_task ON public.client_task_attachments(task_id);
CREATE INDEX idx_client_task_activity_client ON public.client_task_activity(client_id, created_at DESC);

-- Função: pode excluir definitivamente?
CREATE OR REPLACE FUNCTION public.can_hard_delete(_org_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_platform_admin() OR EXISTS (
    SELECT 1 FROM public.workspace_members m
    WHERE m.organization_id = _org_id AND m.user_id = auth.uid()
      AND m.status = 'active' AND m.role IN ('owner','admin')
  )
$$;

-- Policies
CREATE POLICY "pipelines_read" ON public.client_pipelines FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "pipelines_write" ON public.client_pipelines FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "pipelines_update" ON public.client_pipelines FOR UPDATE TO authenticated USING (public.is_workspace_member(organization_id)) WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "pipelines_delete" ON public.client_pipelines FOR DELETE TO authenticated USING (public.can_hard_delete(organization_id));

CREATE POLICY "columns_read" ON public.client_pipeline_columns FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "columns_write" ON public.client_pipeline_columns FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "columns_update" ON public.client_pipeline_columns FOR UPDATE TO authenticated USING (public.is_workspace_member(organization_id)) WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "columns_delete" ON public.client_pipeline_columns FOR DELETE TO authenticated USING (public.can_hard_delete(organization_id));

CREATE POLICY "ctasks_read" ON public.client_tasks FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "ctasks_write" ON public.client_tasks FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "ctasks_update" ON public.client_tasks FOR UPDATE TO authenticated USING (public.is_workspace_member(organization_id)) WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "ctasks_delete" ON public.client_tasks FOR DELETE TO authenticated USING (public.can_hard_delete(organization_id));

CREATE POLICY "checklist_read" ON public.client_task_checklist FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "checklist_write" ON public.client_task_checklist FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "checklist_update" ON public.client_task_checklist FOR UPDATE TO authenticated USING (public.is_workspace_member(organization_id)) WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "checklist_delete" ON public.client_task_checklist FOR DELETE TO authenticated USING (public.is_workspace_member(organization_id));

CREATE POLICY "comments_read" ON public.client_task_comments FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "comments_write" ON public.client_task_comments FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id) AND user_id = auth.uid());
CREATE POLICY "comments_update" ON public.client_task_comments FOR UPDATE TO authenticated USING (user_id = auth.uid() AND public.is_workspace_member(organization_id)) WITH CHECK (user_id = auth.uid());
CREATE POLICY "comments_delete" ON public.client_task_comments FOR DELETE TO authenticated USING (public.can_hard_delete(organization_id) OR user_id = auth.uid());

CREATE POLICY "attachments_read" ON public.client_task_attachments FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "attachments_write" ON public.client_task_attachments FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "attachments_update" ON public.client_task_attachments FOR UPDATE TO authenticated USING (public.is_workspace_member(organization_id)) WITH CHECK (public.is_workspace_member(organization_id));
CREATE POLICY "attachments_delete" ON public.client_task_attachments FOR DELETE TO authenticated USING (public.can_hard_delete(organization_id));

CREATE POLICY "ctaskactivity_read" ON public.client_task_activity FOR SELECT TO authenticated USING (public.is_workspace_member(organization_id));
CREATE POLICY "ctaskactivity_write" ON public.client_task_activity FOR INSERT TO authenticated WITH CHECK (public.is_workspace_member(organization_id));

-- updated_at
CREATE TRIGGER trg_client_pipelines_updated BEFORE UPDATE ON public.client_pipelines FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_client_columns_updated BEFORE UPDATE ON public.client_pipeline_columns FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_client_tasks_updated BEFORE UPDATE ON public.client_tasks FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_client_checklist_updated BEFORE UPDATE ON public.client_task_checklist FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Histórico automático das tarefas
CREATE OR REPLACE FUNCTION public.log_client_task_activity()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_desc text;
  v_from text;
  v_to text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_desc := 'criou a tarefa "' || NEW.title || '"';
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.column_id IS DISTINCT FROM OLD.column_id THEN
      SELECT name INTO v_from FROM public.client_pipeline_columns WHERE id = OLD.column_id;
      SELECT name INTO v_to FROM public.client_pipeline_columns WHERE id = NEW.column_id;
      v_desc := 'moveu "' || NEW.title || '" de ' || COALESCE(v_from,'?') || ' para ' || COALESCE(v_to,'?');
    ELSIF NEW.archived_at IS DISTINCT FROM OLD.archived_at THEN
      v_desc := CASE WHEN NEW.archived_at IS NULL THEN 'restaurou "' ELSE 'arquivou "' END || NEW.title || '"';
    ELSIF NEW.due_date IS DISTINCT FROM OLD.due_date THEN
      v_desc := 'alterou o prazo de "' || NEW.title || '"';
    ELSIF NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
      v_desc := 'alterou o responsável de "' || NEW.title || '"';
    ELSIF NEW.priority IS DISTINCT FROM OLD.priority THEN
      v_desc := 'alterou a prioridade de "' || NEW.title || '"';
    ELSIF NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description THEN
      v_desc := 'editou "' || NEW.title || '"';
    ELSE
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.client_task_activity (organization_id, client_id, task_id, user_id, description)
  VALUES (NEW.organization_id, NEW.client_id, NEW.id, auth.uid(), v_desc);
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_client_task_activity
AFTER INSERT OR UPDATE ON public.client_tasks
FOR EACH ROW EXECUTE FUNCTION public.log_client_task_activity();
