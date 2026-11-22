-- 1. Consolidar: 1 usuário = 1 workspace ativo
WITH ranked AS (
  SELECT m.id, m.user_id,
         row_number() OVER (
           PARTITION BY m.user_id
           ORDER BY (p.organization_id = m.organization_id) DESC NULLS LAST, m.created_at
         ) AS rn
  FROM public.workspace_members m
  LEFT JOIN public.profiles p ON p.id = m.user_id
  WHERE m.status = 'active'
)
UPDATE public.workspace_members wm
   SET status = 'suspended', updated_at = now()
  FROM ranked r
 WHERE wm.id = r.id AND r.rn > 1;

UPDATE public.profiles p
   SET organization_id = m.organization_id
  FROM public.workspace_members m
 WHERE m.user_id = p.id AND m.status = 'active'
   AND (p.organization_id IS NULL OR p.organization_id <> m.organization_id);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_members_single_active_user
  ON public.workspace_members (user_id) WHERE status = 'active';

CREATE OR REPLACE FUNCTION public.enforce_single_workspace()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'active' AND EXISTS (
    SELECT 1 FROM public.workspace_members m
    WHERE m.user_id = NEW.user_id AND m.status = 'active' AND m.id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'Cada usuário pode estar vinculado a apenas um workspace no Lead Flow.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_single_workspace ON public.workspace_members;
CREATE TRIGGER trg_single_workspace
BEFORE INSERT OR UPDATE ON public.workspace_members
FOR EACH ROW EXECUTE FUNCTION public.enforce_single_workspace();

-- 2. Administradores da plataforma
CREATE TABLE IF NOT EXISTS public.platform_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('owner','admin','support')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_admins TO authenticated;
GRANT ALL ON public.platform_admins TO service_role;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_platform_admin(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = _user_id)
$$;

CREATE POLICY "platform_admins_self_read" ON public.platform_admins
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_platform_admin());

INSERT INTO public.platform_admins (user_id, role)
VALUES ('77ab6110-142a-4c24-a452-389709699a1a', 'owner')
ON CONFLICT (user_id) DO NOTHING;

-- 3. Planos
CREATE TABLE IF NOT EXISTS public.plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  price numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'BRL',
  billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly','quarterly','yearly')),
  limits jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plans TO authenticated;
GRANT ALL ON public.plans TO service_role;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "plans_read" ON public.plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "plans_admin_write" ON public.plans FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- 4. Assinaturas
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL UNIQUE REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.plans(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'trial' CHECK (status IN ('trial','active','past_due','suspended','canceled')),
  billing_cycle text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly','quarterly','yearly')),
  amount numeric(12,2),
  started_at timestamptz NOT NULL DEFAULT now(),
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions_workspace_read" ON public.subscriptions FOR SELECT TO authenticated
  USING (public.is_workspace_member(organization_id) OR public.is_platform_admin());
CREATE POLICY "subscriptions_platform_write" ON public.subscriptions FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- 5. Convites
CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','manager','member')),
  token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','revoked','expired')),
  invited_by uuid,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_invitations_pending_email
  ON public.workspace_invitations (organization_id, lower(email)) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS workspace_invitations_org_idx ON public.workspace_invitations (organization_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_invitations TO authenticated;
GRANT ALL ON public.workspace_invitations TO service_role;
ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "invitations_workspace_manage" ON public.workspace_invitations FOR ALL TO authenticated
  USING (
    public.is_platform_admin()
    OR (public.is_workspace_member(organization_id) AND public.workspace_role(organization_id) IN ('owner','admin'))
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.is_workspace_member(organization_id) AND public.workspace_role(organization_id) IN ('owner','admin'))
  );

-- 6. Visão global da plataforma sobre entidades base
CREATE POLICY "organizations_platform_admin_read" ON public.organizations
  FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY "profiles_platform_admin_read" ON public.profiles
  FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY "workspace_members_platform_admin_read" ON public.workspace_members
  FOR SELECT TO authenticated USING (public.is_platform_admin());
CREATE POLICY "leads_platform_admin_read" ON public.leads
  FOR SELECT TO authenticated USING (public.is_platform_admin());

-- 7. Gatilhos de updated_at
CREATE TRIGGER trg_platform_admins_updated BEFORE UPDATE ON public.platform_admins
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_plans_updated BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_subscriptions_updated BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_invitations_updated BEFORE UPDATE ON public.workspace_invitations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 8. Índices por workspace
CREATE INDEX IF NOT EXISTS leads_org_idx ON public.leads (organization_id);
CREATE INDEX IF NOT EXISTS tasks_org_idx ON public.tasks (organization_id);
CREATE INDEX IF NOT EXISTS activities_org_idx ON public.activities (organization_id);
CREATE INDEX IF NOT EXISTS appointments_org_idx ON public.appointments (organization_id);
CREATE INDEX IF NOT EXISTS finance_entries_org_idx ON public.finance_entries (organization_id);
CREATE INDEX IF NOT EXISTS whatsapp_messages_org_idx ON public.whatsapp_messages (organization_id);

-- 9. Assinatura inicial (trial) para workspaces existentes, sem valores fictícios
INSERT INTO public.subscriptions (organization_id, status, started_at, current_period_start)
SELECT o.id, 'trial', o.created_at, o.created_at
FROM public.organizations o
ON CONFLICT (organization_id) DO NOTHING;