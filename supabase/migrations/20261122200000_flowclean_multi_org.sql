-- FlowClean com várias organizações por usuário (ex.: o cliente adiciona a Veazzy
-- como admin para dar suporte). O usuário escolhe qual empresa está usando.

-- Antes: um único FlowClean ativo por usuário.
drop index if exists public.fc_members_one_active_per_user;
create index if not exists fc_members_user_idx on public.fc_members (user_id) where status = 'active';

-- Empresa do FlowClean escolhida pelo usuário (null = a primeira disponível).
alter table public.profiles
  add column if not exists fc_organization_id uuid references public.organizations(id) on delete set null;
