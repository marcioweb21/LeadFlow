-- 1. Remover a trava de "um workspace por usuário"
DROP TRIGGER IF EXISTS trg_single_workspace ON public.workspace_members;
DROP FUNCTION IF EXISTS public.enforce_single_workspace();
DROP INDEX IF EXISTS public.workspace_members_single_active_user;

-- 2. Reativar as associações suspensas pela consolidação anterior
UPDATE public.workspace_members
   SET status = 'active', updated_at = now()
 WHERE status = 'suspended';

-- 3. Evitar duplicidade da mesma pessoa no mesmo workspace
DELETE FROM public.workspace_members m
 USING public.workspace_members k
 WHERE m.user_id = k.user_id
   AND m.organization_id = k.organization_id
   AND m.id > k.id;

CREATE UNIQUE INDEX IF NOT EXISTS workspace_members_org_user_unique
  ON public.workspace_members (organization_id, user_id);
CREATE INDEX IF NOT EXISTS workspace_members_active_user_idx
  ON public.workspace_members (user_id) WHERE status = 'active';

-- 4. Metadados da associação
ALTER TABLE public.workspace_members
  ADD COLUMN IF NOT EXISTS joined_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS invited_by uuid;

-- 5. Convites: estado recusado + leitura pelo convidado
ALTER TABLE public.workspace_invitations DROP CONSTRAINT IF EXISTS workspace_invitations_status_check;
ALTER TABLE public.workspace_invitations
  ADD CONSTRAINT workspace_invitations_status_check
  CHECK (status IN ('pending','accepted','revoked','expired','declined'));

CREATE INDEX IF NOT EXISTS workspace_invitations_email_idx
  ON public.workspace_invitations (lower(email));

DROP POLICY IF EXISTS "invitations_invitee_read" ON public.workspace_invitations;
CREATE POLICY "invitations_invitee_read" ON public.workspace_invitations
  FOR SELECT TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));