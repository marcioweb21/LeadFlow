-- 1. Workspace (organizations) metadata -------------------------------------
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS created_by uuid,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

UPDATE public.organizations
SET slug = COALESCE(
  slug,
  regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g') || '-' || left(replace(id::text, '-', ''), 6)
)
WHERE slug IS NULL;

ALTER TABLE public.organizations ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS organizations_slug_key ON public.organizations (slug);

DO $$ BEGIN
  ALTER TABLE public.organizations
    ADD CONSTRAINT organizations_status_check CHECK (status IN ('active', 'archived'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP TRIGGER IF EXISTS trg_organizations_updated ON public.organizations;
CREATE TRIGGER trg_organizations_updated BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 2. Workspace membership ----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'manager', 'member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS workspace_members_user_idx ON public.workspace_members (user_id);
CREATE INDEX IF NOT EXISTS workspace_members_org_idx ON public.workspace_members (organization_id);

GRANT SELECT ON public.workspace_members TO authenticated;
GRANT ALL ON public.workspace_members TO service_role;

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_workspace_members_updated ON public.workspace_members;
CREATE TRIGGER trg_workspace_members_updated BEFORE UPDATE ON public.workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 3. Membership helpers (security definer, avoid RLS recursion) --------------
CREATE OR REPLACE FUNCTION public.is_workspace_member(_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE organization_id = _org_id
      AND user_id = auth.uid()
      AND status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.workspace_role(_org_id uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.workspace_members
  WHERE organization_id = _org_id AND user_id = auth.uid() AND status = 'active'
  LIMIT 1
$$;

-- 4. Backfill memberships from the current single-org model ------------------
INSERT INTO public.workspace_members (organization_id, user_id, role, status)
SELECT p.organization_id,
       p.id,
       CASE
         WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.organization_id = p.organization_id AND r.role = 'admin') THEN 'owner'
         WHEN EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id AND r.organization_id = p.organization_id AND r.role = 'manager') THEN 'manager'
         ELSE 'member'
       END,
       'active'
FROM public.profiles p
WHERE p.organization_id IS NOT NULL
ON CONFLICT (organization_id, user_id) DO NOTHING;

UPDATE public.organizations o
SET created_by = COALESCE(o.created_by, (
  SELECT m.user_id FROM public.workspace_members m
  WHERE m.organization_id = o.id ORDER BY m.role = 'owner' DESC, m.created_at LIMIT 1
));

-- 5. Active workspace must be a workspace the user belongs to ----------------
CREATE OR REPLACE FUNCTION public.current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.organization_id
  FROM public.profiles p
  WHERE p.id = auth.uid()
    AND p.organization_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.organization_id = p.organization_id
        AND m.user_id = p.id
        AND m.status = 'active'
    )
$$;

CREATE OR REPLACE FUNCTION public.enforce_active_workspace_membership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.organization_id IS DISTINCT FROM OLD.organization_id)
     AND auth.uid() = NEW.id
     AND NOT EXISTS (
       SELECT 1 FROM public.workspace_members m
       WHERE m.organization_id = NEW.organization_id AND m.user_id = NEW.id AND m.status = 'active'
     )
  THEN
    RAISE EXCEPTION 'Usuário não é membro deste workspace';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_active_workspace ON public.profiles;
CREATE TRIGGER trg_profiles_active_workspace BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_active_workspace_membership();

-- 6. Policies ----------------------------------------------------------------
DROP POLICY IF EXISTS "members read own memberships" ON public.workspace_members;
CREATE POLICY "members read own memberships" ON public.workspace_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_workspace_member(organization_id));

DROP POLICY IF EXISTS "org members read own org" ON public.organizations;
CREATE POLICY "workspace members read their workspaces" ON public.organizations
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(id));

DROP POLICY IF EXISTS "admins update own org" ON public.organizations;
CREATE POLICY "workspace admins update workspace" ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.workspace_role(id) IN ('owner', 'admin'))
  WITH CHECK (public.workspace_role(id) IN ('owner', 'admin'));

DROP POLICY IF EXISTS "authenticated can create org" ON public.organizations;
CREATE POLICY "authenticated can create workspace" ON public.organizations
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() OR created_by IS NULL);

DROP POLICY IF EXISTS "read profiles in org" ON public.profiles;
CREATE POLICY "read profiles sharing a workspace" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.workspace_members m
      WHERE m.user_id = profiles.id
        AND m.status = 'active'
        AND public.is_workspace_member(m.organization_id)
    )
  );

DROP POLICY IF EXISTS "read roles in org" ON public.user_roles;
CREATE POLICY "read roles in accessible workspaces" ON public.user_roles
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(organization_id));
