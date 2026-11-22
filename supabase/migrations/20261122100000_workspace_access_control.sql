-- Controle de acesso por workspace e por usuário.
--
-- 1) role_permissions passa a ter organization_id:
--    - linhas com organization_id NULL são o PADRÃO da plataforma;
--    - um workspace que personaliza suas permissões ganha uma cópia própria
--      (linhas com o seu organization_id), que substitui o padrão só para ele.
--    Antes, qualquer dono de workspace alterava a tabela global e mudava as
--    permissões de todos os outros workspaces.
-- 2) user_module_access: exceções por usuário (liga/desliga uma área para uma
--    pessoa específica, por cima do papel). Dono/admin do workspace sempre tem
--    acesso total.
-- 3) has_permission considera as duas coisas, então o bloqueio vale também
--    nas policies do banco, não só no menu.

-- ============================== 1. Permissões por workspace ==============================
ALTER TABLE public.role_permissions
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE;

ALTER TABLE public.role_permissions DROP CONSTRAINT IF EXISTS role_permissions_role_permission_key;
DROP INDEX IF EXISTS public.role_permissions_role_permission_key;
CREATE UNIQUE INDEX IF NOT EXISTS role_permissions_scope_key
  ON public.role_permissions (COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'::uuid), role, permission);
CREATE INDEX IF NOT EXISTS idx_role_permissions_org ON public.role_permissions (organization_id);

-- Permissões efetivas de um workspace: as próprias, se ele personalizou; senão, o padrão.
CREATE OR REPLACE FUNCTION public.workspace_role_permissions(_org_id uuid)
RETURNS TABLE (role public.app_role, permission text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT rp.role, rp.permission FROM public.role_permissions rp
  WHERE CASE
    WHEN EXISTS (SELECT 1 FROM public.role_permissions x WHERE x.organization_id = _org_id)
      THEN rp.organization_id = _org_id
    ELSE rp.organization_id IS NULL
  END
$$;
REVOKE ALL ON FUNCTION public.workspace_role_permissions(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_role_permissions(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admins gerenciam permissões" ON public.role_permissions;
DROP POLICY IF EXISTS "Membros ativos leem permissões" ON public.role_permissions;
DROP POLICY IF EXISTS "Autenticados leem permissões" ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_read ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_workspace_write ON public.role_permissions;
DROP POLICY IF EXISTS role_permissions_platform_write ON public.role_permissions;

-- Leitura: padrão da plataforma + permissões dos workspaces de que a pessoa participa.
CREATE POLICY role_permissions_read ON public.role_permissions FOR SELECT TO authenticated
  USING (organization_id IS NULL OR public.is_workspace_member(organization_id) OR public.is_platform_admin());
-- Escrita no workspace: só dono/admin daquele workspace, e só nas linhas dele.
CREATE POLICY role_permissions_workspace_write ON public.role_permissions FOR ALL TO authenticated
  USING (organization_id IS NOT NULL AND public.workspace_role(organization_id) IN ('owner','admin'))
  WITH CHECK (organization_id IS NOT NULL AND public.workspace_role(organization_id) IN ('owner','admin'));
-- Padrão da plataforma: só administradores da plataforma.
CREATE POLICY role_permissions_platform_write ON public.role_permissions FOR ALL TO authenticated
  USING (organization_id IS NULL AND public.is_platform_admin())
  WITH CHECK (organization_id IS NULL AND public.is_platform_admin());

-- ============================== 2. Exceções por usuário ==============================
CREATE TABLE IF NOT EXISTS public.user_module_access (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module text NOT NULL CHECK (module IN ('commercial','clients','management','finance','people','automations','settings')),
  enabled boolean NOT NULL,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id, module)
);
CREATE INDEX IF NOT EXISTS idx_user_module_access_user ON public.user_module_access (user_id, organization_id);
DROP TRIGGER IF EXISTS trg_user_module_access_updated ON public.user_module_access;
CREATE TRIGGER trg_user_module_access_updated BEFORE UPDATE ON public.user_module_access
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_module_access TO authenticated;
GRANT ALL ON public.user_module_access TO service_role;
ALTER TABLE public.user_module_access ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_module_access_read ON public.user_module_access;
DROP POLICY IF EXISTS user_module_access_write ON public.user_module_access;
CREATE POLICY user_module_access_read ON public.user_module_access FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.workspace_role(organization_id) IN ('owner','admin') OR public.is_platform_admin());
CREATE POLICY user_module_access_write ON public.user_module_access FOR ALL TO authenticated
  USING (public.workspace_role(organization_id) IN ('owner','admin'))
  WITH CHECK (public.workspace_role(organization_id) IN ('owner','admin'));

-- Área (módulo) a que cada permissão fina pertence. Espelha MODULE_PERMISSIONS
-- em src/lib/access-control.ts.
CREATE OR REPLACE FUNCTION public.permission_module(_permission text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE split_part(_permission, '.', 1)
    WHEN 'module' THEN split_part(_permission, '.', 2)
    WHEN 'clients' THEN 'clients'
    WHEN 'contracts' THEN 'management'
    WHEN 'management' THEN 'management'
    WHEN 'finance' THEN 'finance'
    WHEN 'people' THEN 'people'
    ELSE NULL
  END
$$;

-- ============================== 3. has_permission ==============================
CREATE OR REPLACE FUNCTION public.has_permission(_permission text, _org_id uuid DEFAULT public.current_org_id())
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _org_id IS NOT NULL AND (
    -- Dono/admin do workspace: acesso total, sem exceções.
    EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.organization_id = _org_id AND m.user_id = auth.uid()
        AND m.status = 'active' AND m.role IN ('owner','admin')
    )
    OR COALESCE(
      -- Exceção do usuário para a área desta permissão, se houver.
      (SELECT uma.enabled FROM public.user_module_access uma
        WHERE uma.organization_id = _org_id AND uma.user_id = auth.uid()
          AND uma.module = public.permission_module(_permission)),
      -- Senão, o papel do usuário com as permissões efetivas do workspace.
      EXISTS (
        SELECT 1 FROM public.user_roles ur
        JOIN public.workspace_role_permissions(_org_id) rp ON rp.role = ur.role
        WHERE ur.user_id = auth.uid() AND ur.organization_id = _org_id
          AND (rp.permission = _permission OR rp.permission = '*')
      )
    )
  )
$$;
REVOKE ALL ON FUNCTION public.has_permission(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(text, uuid) TO authenticated, service_role;
