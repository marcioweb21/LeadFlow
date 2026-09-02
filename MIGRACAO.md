# Migração de infraestrutura — LeadFlow

Objetivo: reduzir a dependência de serviços proprietários da Lovable, mantendo
o Supabase como backend (PostgreSQL, Auth, Storage, RLS) e o Lovable apenas
como ambiente de desenvolvimento/frontend.

Nenhuma funcionalidade, rota, dado ou identificador foi removido ou alterado.

## Estado atual (auditoria)

| Camada | Onde roda hoje | Dependência Lovable |
| --- | --- | --- |
| Banco de dados | Supabase PostgreSQL | nenhuma |
| Autenticação | Supabase Auth | nenhuma (após esta etapa) |
| Storage (`whatsapp-media`) | Supabase Storage | nenhuma |
| RLS / policies | Supabase | nenhuma |
| Server functions (`src/lib/*.functions.ts`) | worker de hospedagem do app | hospedagem |
| Webhook WhatsApp (`/api/public/whatsapp/$connectionId`) | worker de hospedagem do app | hospedagem |
| Meta CAPI (`src/lib/meta.server.ts`) | worker de hospedagem do app | hospedagem |

## Concluído

### 1. Login com Google sem intermediário
- `src/routes/auth.tsx` agora usa `supabase.auth.signInWithOAuth({ provider: "google" })`
  diretamente, com retorno em `/auth`.
- O retorno do OAuth é lido com `supabase.auth.getSession()` e copiado para o
  armazenamento de sessão próprio do app (`src/lib/auth-session.ts`), que continua
  sendo a fonte única usada pelos guards de rota e pelo middleware das server
  functions. Layout, textos e fluxo de e-mail/senha permanecem idênticos.
- O broker `src/integrations/lovable/` e a dependência `@lovable.dev/cloud-auth-js`
  foram removidos do projeto.

**Ação necessária no backend (uma vez):** habilitar o provedor Google no Supabase
Auth com Client ID e Client Secret do Google Cloud, e cadastrar as URLs de
redirecionamento `https://<dominio>/auth` (produção, preview e domínio próprio).
Enquanto isso não for feito, o botão exibe "Login com Google ainda não está
habilitado no backend" — e-mail/senha continua funcionando normalmente.

## Pendente / bloqueado

### 2. Tabelas de resiliência (migração aditiva pronta, não aplicada)
Uma migração aditiva foi preparada com:
- `whatsapp_webhook_inbox` — fila durável dos eventos brutos do provedor de
  WhatsApp, com deduplicação por `provider_message_id` e reprocessamento.
- `conversion_events_outbox` — registro idempotente dos eventos enviados ao Meta.
- Índice único de idempotência em `automation_jobs`.

**Bloqueio:** o backend hospedado está pausado no momento e não aceita migrações.
Assim que voltar a ficar ativo, a migração precisa ser aplicada antes das etapas
seguintes.

### 3. Portabilidade da camada server-side
As ~128 server functions e o webhook público continuam íntegros e funcionando.
Elas são código do próprio repositório (TanStack Start) — não são um serviço
proprietário — então a portabilidade se resolve publicando o app em um host
próprio (qualquer runtime compatível com Cloudflare Workers/Node), sem reescrita.

Reescrever essa camada em Edge Functions do Supabase exigiria portar
integralmente `src/lib/whatsapp/*` (≈1.700 linhas, incluindo os provedores WAME
e Z-API) e o motor de agendamento. Isso é uma reescrita de risco alto e não foi
executado, conforme a regra de segurança de não fazer mudanças que possam
quebrar comportamento existente sem validação.

### 4. Motor de automações
As tabelas `automation_flows`, `automation_steps`, `automation_enrollments`,
`automation_jobs` e `automation_logs` existem, mas **não há executor em runtime**.
As regras `stop_on_reply` e `allow_reentry` estão persistidas e prontas para
serem consumidas quando o executor for implementado.

## Ordem recomendada dos próximos passos

1. Reativar o backend hospedado.
2. Aplicar a migração aditiva das tabelas de resiliência.
3. Habilitar o provedor Google no Supabase Auth com as credenciais do Google Cloud.
4. Definir o host próprio para publicar o frontend + server functions.
5. Implementar o executor de automações consumindo `automation_jobs`.
