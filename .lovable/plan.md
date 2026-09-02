# Migração de infraestrutura do LeadFlow para o Supabase

## O que a auditoria encontrou (fatos verificados no código)

Antes de propor mudanças, o estado real do projeto hoje:

- **Banco, Auth e Storage já são Supabase de verdade.** Não existe "banco nativo do Lovable". Todas as tabelas (leads, pipelines, quizzes, appointments, automation_flows, whatsapp_*, integrations, profiles, user_roles…) estão em PostgreSQL Supabase com RLS. O Storage já é usado em `src/lib/whatsapp/connector.server.ts` (bucket `whatsapp-media`). Login por e-mail/senha já é 100% Supabase Auth (`src/lib/auth.functions.ts`).
- **Lovable Cloud é o próprio Supabase.** Ele não pode ser "desconectado" ou trocado por outro Supabase neste projeto — é a mesma infraestrutura, com o painel exposto dentro do Lovable. Trocar de projeto Supabase significaria migrar dados para um projeto novo, o que não é possível a partir daqui sem risco de perda; e não traria ganho, porque o banco atual já é o Supabase que você quer usar.
- **A dependência operacional real é a hospedagem do backend.** Existem ~128 server functions TanStack (`src/lib/*.functions.ts`) mais o webhook `src/routes/api/public/whatsapp/$connectionId.ts` rodando no worker publicado pela Lovable. Elas concentram: `service_role`, motor de agendamento (`booking.server.ts`), Meta CAPI (`meta.server.ts`, `conversions.server.ts`), WhatsApp (`whatsapp/*.server.ts`), analytics de formulário e CRM.
- **Acoplamentos específicos da Lovable no runtime**, que são o alvo real desta migração:
  1. `src/integrations/lovable/index.ts` + `@lovable.dev/cloud-auth-js` — login Google passa pelo broker da Lovable (`src/routes/auth.tsx:61`).
  2. `src/integrations/supabase/previewAuthStorage.ts` — storage de sessão específico do preview.
  3. `src/lib/lovable-error-reporting.ts` — telemetria de erro (só no navegador, sem impacto funcional).
  4. Domínio de publicação `*.lovable.app` (seu domínio próprio `leadflow.veazzy.site` já está apontado).
  5. `LOVABLE_API_KEY` (AI Gateway) presente nos secrets.
- **Não existem Edge Functions** em `supabase/functions/` e nenhum cron/pg_cron configurado. Não há motor de execução de automações rodando — `automation_flows` hoje é só configuração persistida.

Esclarecimento importante e honesto: **ficar sem créditos no Lovable não derruba o app publicado.** Créditos afetam o editor/IA. O que amarra o LeadFlow à Lovable é a hospedagem do frontend+server functions e o broker de login Google. É exatamente isso que este plano remove.

## O que será feito

### 1. Remover o broker de login da Lovable (você aprovou)
- Configurar o provedor **Google nativo no Supabase Auth** (você fornece Client ID/Secret do Google Cloud; eu configuro o provedor e as URLs de redirect).
- Trocar `lovable.auth.signInWithOAuth("google", …)` por `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } })` em `src/routes/auth.tsx`, mantendo botão, textos e layout idênticos.
- Remover `src/integrations/lovable/index.ts` e a dependência `@lovable.dev/cloud-auth-js`.
- Callback tratado na rota pública `/auth` já existente; sessão continua sendo gerida por `src/lib/auth-session.ts`.

### 2. Tornar a sessão independente do preview da Lovable
- `previewAuthStorage` passa a ser usado apenas como fallback dentro do editor; fora dele o cliente usa `localStorage` padrão do Supabase. Sem mudança visível de comportamento no app publicado.

### 3. Isolar a telemetria da Lovable
- `reportLovableError` vira no-op seguro quando os globais `__lovableEvents` não existem (já é o caso hoje, apenas será explicitado e isolado), garantindo que o app não dependa do script da plataforma.

### 4. Mover para o Supabase o que precisa rodar mesmo com o app fora do ar
Serão criadas **Edge Functions Supabase** apenas para o que é assíncrono/externo e crítico — sem tocar em nenhuma tela:
- `whatsapp-webhook` — recebe eventos do provedor WAME/Z-API, idempotente por `message_id`. A rota atual `/api/public/whatsapp/:connectionId` continua funcionando em paralelo (nada é removido antes de validar).
- `meta-capi` — envio server-side de eventos Meta com o mesmo `event_id`/deduplicação atual, reutilizando a lógica de `meta.server.ts` portada literalmente (mesmo hashing, mesmos campos, sem eventos novos).
- `automation-runner` — executor agendado via `pg_cron` + `pg_net`, respeitando `stop_on_reply`, `allow_reentry` e os delays já persistidos. Executa com lock por enrollment para não duplicar disparos.
Os secrets ficam apenas no backend (Supabase Function Secrets). Nenhuma chave privada vai para o frontend.

### 5. Banco e dados
- Nenhum DROP, nenhuma alteração de ID, nenhum registro recriado.
- Migrações apenas aditivas: tabelas de controle de execução das automações (`automation_enrollments`/`automation_jobs` se ausentes) e índices de idempotência, cada uma com GRANTs e RLS por organização.
- Antes de qualquer migração, exporto um inventário do schema atual (tabelas, colunas, FKs, policies, triggers) como documento de referência.

### 6. Portabilidade de hospedagem
Você respondeu que não tem host próprio hoje. Então o objetivo aqui é deixar o projeto **pronto para sair a qualquer momento, sem reescrita**:
- Nenhum código passa a depender de variável exclusiva da Lovable; toda config vem de `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e secrets de integração.
- Documento `MIGRACAO.md` com o passo a passo de deploy do mesmo repositório em Cloudflare Workers ou Vercel (build já é Vite/TanStack padrão) e a lista exata de variáveis.
- Enquanto você não tiver host, o app continua publicado na Lovable — mas sem nenhum acoplamento que impeça a saída.

## O que NÃO será feito
- Nenhuma mudança de design, texto, rota, componente ou UX.
- Nenhuma reescrita das ~128 server functions (você escolheu portar a hospedagem, não reescrever).
- Nenhuma remoção de funcionalidade, nenhum dado apagado, nenhum ID alterado.
- Nenhuma troca de projeto Supabase (o atual já é o seu banco Supabase real).

## Ordem de execução
1. Inventário do schema + relatório de auditoria detalhado.
2. Google OAuth nativo + remoção do broker.
3. Isolamento de sessão e telemetria.
4. Migrações aditivas de controle de automação.
5. Edge Functions (`whatsapp-webhook`, `meta-capi`, `automation-runner`) + secrets.
6. Cron via `pg_cron`.
7. Testes de regressão (login, pipeline, quiz, agenda, WhatsApp, tracking, dashboards).
8. Só então desativar o caminho antigo do webhook, depois de confirmado o novo.

## Detalhes técnicos
- Arquivos tocados no frontend: `src/routes/auth.tsx`, `src/integrations/supabase/client.ts` (fallback de storage), `src/lib/lovable-error-reporting.ts`. Nada mais.
- Arquivos removidos: `src/integrations/lovable/index.ts`, dependência `@lovable.dev/cloud-auth-js`.
- Novos: `supabase/functions/*`, `MIGRACAO.md`, migrações SQL aditivas.
- Cada Edge Function: validação de payload com Zod, verificação de origem/assinatura quando aplicável, tratamento de erro com log estruturado, idempotência por chave de evento.

## O que precisa de você
1. **Client ID e Client Secret do Google Cloud** (OAuth 2.0 Web application), com os redirect URIs que eu informarei.
2. Decisão futura sobre host próprio (Cloudflare é o caminho mais direto para este stack) — não bloqueia nada agora.
