-- FlowClean — dados fiscais/região do higienizador e convite por link.
--
-- Migração ADITIVA: só acrescenta colunas em fc_cleaners e uma tabela nova.
-- Como as demais tabelas fc_*, a nova tabela nega acesso pela Data API (RLS
-- sem policies); toda leitura/escrita passa pelas server functions.

-- ---------- Novos campos do higienizador ----------
ALTER TABLE public.fc_cleaners
  ADD COLUMN IF NOT EXISTS cpf text,
  ADD COLUMN IF NOT EXISTS mei text,
  ADD COLUMN IF NOT EXISTS service_region text;

-- ---------- Convites por link ----------
-- O token em texto puro só existe no link entregue ao higienizador; aqui fica
-- apenas o hash SHA-256.
CREATE TABLE IF NOT EXISTS public.fc_cleaner_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  -- Rótulo opcional para o administrador reconhecer o convite (ex.: "João").
  label text,
  -- Quando preenchido, o convite completa um cadastro que já existe (sem acesso).
  cleaner_id uuid REFERENCES public.fc_cleaners(id) ON DELETE CASCADE,
  created_by uuid,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  used_at timestamptz,
  used_cleaner_id uuid REFERENCES public.fc_cleaners(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fc_cleaner_invites_org_idx
  ON public.fc_cleaner_invites (organization_id, created_at DESC);

ALTER TABLE public.fc_cleaner_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fc_cleaner_invites FROM anon, authenticated;
GRANT ALL ON public.fc_cleaner_invites TO service_role;
