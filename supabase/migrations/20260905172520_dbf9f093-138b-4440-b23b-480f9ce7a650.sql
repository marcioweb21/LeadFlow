-- 1) evita duplicidade
CREATE UNIQUE INDEX IF NOT EXISTS role_permissions_role_permission_key
  ON public.role_permissions (role, permission);

-- 2) escrita apenas para owner/admin do workspace
DROP POLICY IF EXISTS "Admins gerenciam permissões" ON public.role_permissions;
CREATE POLICY "Admins gerenciam permissões"
ON public.role_permissions
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role IN ('owner', 'admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.workspace_members wm
    WHERE wm.user_id = auth.uid()
      AND wm.status = 'active'
      AND wm.role IN ('owner', 'admin')
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;

-- 3) permissões de área (módulos) padrão
INSERT INTO public.role_permissions (role, permission)
VALUES
  ('admin','*'),
  ('ceo','*'),
  ('manager','module.commercial'),
  ('manager','module.clients'),
  ('manager','module.management'),
  ('manager','module.finance'),
  ('manager','module.people'),
  ('manager','module.automations'),
  ('closer','module.commercial'),
  ('closer','module.clients'),
  ('sdr','module.commercial'),
  ('viewer','module.commercial')
ON CONFLICT (role, permission) DO NOTHING;

-- 4) o viewer não deve mais herdar acessos financeiros/gestão legados
DELETE FROM public.role_permissions
WHERE role = 'viewer'
  AND permission IN ('finance.view','management.view','people.view','contracts.view');

DELETE FROM public.role_permissions
WHERE role = 'closer'
  AND permission = 'management.view';