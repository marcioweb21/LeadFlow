-- 1. Identificação do tipo de conta no workspace
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'paid',
  ADD COLUMN IF NOT EXISTS trial_status text,
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_invite_id uuid;

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_account_type_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_account_type_check
  CHECK (account_type IN ('paid','test','internal'));

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_trial_status_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_trial_status_check
  CHECK (trial_status IS NULL OR trial_status IN ('pending','active','expired','suspended','revoked'));

CREATE INDEX IF NOT EXISTS organizations_account_type_idx ON public.organizations(account_type);

-- 2. Convites de teste (apenas hash do token é armazenado)
CREATE TABLE IF NOT EXISTS public.test_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  max_signups integer NOT NULL DEFAULT 10,
  signup_count integer NOT NULL DEFAULT 0,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_invites TO authenticated;
GRANT ALL ON public.test_invites TO service_role;
ALTER TABLE public.test_invites ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform admins manage test invites" ON public.test_invites;
CREATE POLICY "platform admins manage test invites" ON public.test_invites
  FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- 3. Solicitações de conta de teste
CREATE TABLE IF NOT EXISTS public.test_account_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id uuid REFERENCES public.test_invites(id) ON DELETE SET NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  company text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','active','rejected','expired','suspended','revoked')),
  decided_at timestamptz,
  decided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_activity_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_account_requests TO authenticated;
GRANT ALL ON public.test_account_requests TO service_role;
ALTER TABLE public.test_account_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform admins manage test requests" ON public.test_account_requests;
CREATE POLICY "platform admins manage test requests" ON public.test_account_requests
  FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE INDEX IF NOT EXISTS test_account_requests_status_idx ON public.test_account_requests(status);
CREATE INDEX IF NOT EXISTS test_account_requests_org_idx ON public.test_account_requests(organization_id);

-- 4. Histórico administrativo
CREATE TABLE IF NOT EXISTS public.test_account_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES public.test_account_requests(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  action text NOT NULL,
  old_value text,
  new_value text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.test_account_events TO authenticated;
GRANT ALL ON public.test_account_events TO service_role;
ALTER TABLE public.test_account_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform admins read test events" ON public.test_account_events;
CREATE POLICY "platform admins read test events" ON public.test_account_events
  FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE INDEX IF NOT EXISTS test_account_events_request_idx ON public.test_account_events(request_id);

-- 5. Configurações globais (linha única)
CREATE TABLE IF NOT EXISTS public.test_account_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  default_trial_days integer NOT NULL DEFAULT 30,
  max_accounts integer NOT NULL DEFAULT 10,
  require_approval boolean NOT NULL DEFAULT true,
  allow_multiple_per_email boolean NOT NULL DEFAULT false,
  allow_new_invite boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.test_account_settings TO authenticated;
GRANT ALL ON public.test_account_settings TO service_role;
ALTER TABLE public.test_account_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "platform admins manage test settings" ON public.test_account_settings;
CREATE POLICY "platform admins manage test settings" ON public.test_account_settings
  FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
INSERT INTO public.test_account_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

-- 6. Gatilhos de updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS update_test_invites_updated_at ON public.test_invites;
CREATE TRIGGER update_test_invites_updated_at BEFORE UPDATE ON public.test_invites
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_test_requests_updated_at ON public.test_account_requests;
CREATE TRIGGER update_test_requests_updated_at BEFORE UPDATE ON public.test_account_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_test_settings_updated_at ON public.test_account_settings;
CREATE TRIGGER update_test_settings_updated_at BEFORE UPDATE ON public.test_account_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();