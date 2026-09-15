-- 1) Funções SECURITY DEFINER: remover execução pública/anon; manter apenas o necessário para authenticated
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.proname AS name, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon', f.name, f.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role', f.name, f.args);
  END LOOP;
END $$;

-- Funções usadas por políticas RLS e pelo app precisam continuar executáveis por usuários autenticados
GRANT EXECUTE ON FUNCTION public.current_org_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_can_operate(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_hard_delete(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_overdue_entries(uuid) TO authenticated;

-- 2) role_permissions: leitura restrita a membros ativos de algum workspace
DROP POLICY IF EXISTS "Autenticados leem permissões" ON public.role_permissions;
CREATE POLICY "Membros ativos leem permissões"
ON public.role_permissions
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.user_id = auth.uid() AND wm.status = 'active'
  )
);

-- 3) storage.objects: políticas para o bucket whatsapp-media (1º segmento do path = organization_id)
CREATE POLICY "whatsapp_media_read_members"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "whatsapp_media_insert_members"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "whatsapp_media_update_members"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
)
WITH CHECK (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
);

CREATE POLICY "whatsapp_media_delete_members"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'whatsapp-media'
  AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  AND public.is_workspace_member(((storage.foldername(name))[1])::uuid)
);