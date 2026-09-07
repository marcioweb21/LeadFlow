CREATE TABLE IF NOT EXISTS public.payment_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  type text NOT NULL DEFAULT 'gateway',
  active boolean NOT NULL DEFAULT false,
  is_default boolean NOT NULL DEFAULT false,
  environment text NOT NULL DEFAULT 'sandbox' CHECK (environment IN ('sandbox','production')),
  configured boolean NOT NULL DEFAULT false,
  connected boolean NOT NULL DEFAULT false,
  masked_identifier text,
  last_test_at timestamptz,
  last_test_ok boolean,
  last_test_message text,
  last_event_at timestamptz,
  last_event_type text,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_providers TO authenticated;
GRANT ALL ON public.payment_providers TO service_role;
ALTER TABLE public.payment_providers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform admins manage payment providers"
  ON public.payment_providers FOR ALL TO authenticated
  USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

CREATE UNIQUE INDEX IF NOT EXISTS payment_providers_single_default
  ON public.payment_providers ((is_default)) WHERE is_default;

CREATE TABLE IF NOT EXISTS public.payment_provider_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.payment_providers(id) ON DELETE CASCADE,
  environment text NOT NULL CHECK (environment IN ('sandbox','production')),
  api_key text,
  webhook_token text,
  extra jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider_id, environment)
);

GRANT ALL ON public.payment_provider_credentials TO service_role;
ALTER TABLE public.payment_provider_credentials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No client access to provider credentials"
  ON public.payment_provider_credentials FOR ALL TO authenticated
  USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.payment_provider_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  old_provider text,
  new_provider text NOT NULL,
  admin_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.payment_provider_history TO authenticated;
GRANT ALL ON public.payment_provider_history TO service_role;
ALTER TABLE public.payment_provider_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform admins read provider history"
  ON public.payment_provider_history FOR SELECT TO authenticated
  USING (public.is_platform_admin());
CREATE POLICY "Platform admins write provider history"
  ON public.payment_provider_history FOR INSERT TO authenticated
  WITH CHECK (public.is_platform_admin());

ALTER TABLE public.billing_events ADD COLUMN IF NOT EXISTS normalized_type text;
ALTER TABLE public.billing_events ADD COLUMN IF NOT EXISTS received_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.touch_payment_provider()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

DROP TRIGGER IF EXISTS payment_providers_touch ON public.payment_providers;
CREATE TRIGGER payment_providers_touch BEFORE UPDATE ON public.payment_providers
  FOR EACH ROW EXECUTE FUNCTION public.touch_payment_provider();
DROP TRIGGER IF EXISTS payment_provider_credentials_touch ON public.payment_provider_credentials;
CREATE TRIGGER payment_provider_credentials_touch BEFORE UPDATE ON public.payment_provider_credentials
  FOR EACH ROW EXECUTE FUNCTION public.touch_payment_provider();

INSERT INTO public.payment_providers (name, slug, type, display_order, is_default, active)
VALUES
  ('Asaas', 'asaas', 'gateway', 1, true, true),
  ('Stripe', 'stripe', 'gateway', 2, false, false),
  ('Pagar.me', 'pagarme', 'gateway', 3, false, false),
  ('Mercado Pago', 'mercadopago', 'gateway', 4, false, false)
ON CONFLICT (slug) DO NOTHING;