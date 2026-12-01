# Implantação — LeadFlow / FlowClean

Hospedagem na **Vercel**, banco/autenticação/arquivos no **Supabase**, domínio
`leadflow.veazzy.site` (registrado na **Hostinger**). O projeto não depende mais
do Lovable.

## 1. Supabase (projeto novo)

1. Crie o projeto em supabase.com (região São Paulo, `sa-east-1`). Guarde a senha do banco.
2. **Estrutura do banco** — aplique as migrações de `supabase/migrations/`, em ordem.
   No PowerShell do Windows use `npx.cmd` (o `npx` é bloqueado pela política de scripts):
   ```
   npx.cmd supabase login
   npx.cmd supabase link --project-ref <ref-do-projeto>
   npx.cmd supabase db push --remote
   ```
   Atenção: se existir um `.env` com `SUPABASE_PROJECT_ID` de outro projeto, o CLI
   usa esse valor no lugar do projeto ligado. Confira o "Target" que ele imprime.

   Projeto em produção: **Leadflow** (`jpgkxqdxpxatnvoffkhf`, conta da agência).
   As migrações `20260821203600`, `20260905163100`, `20260905163110` e
   `20261121190000` recriam estrutura que existia no banco do Lovable sem migração
   (17 tabelas, colunas e papéis). O resultado foi conferido contra
   `src/integrations/supabase/types.ts`: o banco novo tem todas as tabelas,
   colunas, tipos, nulos, valores padrão, ligações, funções e enums que o app usa.
3. **Storage** — os buckets privados `whatsapp-media` e `flowclean-media` são
   criados pelas migrações.
4. **Authentication → URL Configuration**
   - Site URL: `https://leadflow.veazzy.site`
   - Redirect URLs: `https://leadflow.veazzy.site/**` e `http://localhost:8080/**`
   Isso já está em `supabase/config.toml` e é aplicado com `npx.cmd supabase config push`.
5. **Authentication → Email Templates** — no plano gratuito o Supabase só aceita
   modelos próprios depois que um SMTP próprio é configurado (passo 6). Depois
   disso, descomente o bloco de modelos em `supabase/config.toml` e rode
   `npx.cmd supabase config push`, ou cole manualmente o HTML de
   `supabase/templates/` e o assunto:

   | Tipo | Arquivo | Assunto |
   | --- | --- | --- |
   | Confirm signup | `confirmation.html` | Confirme seu e-mail |
   | Invite user | `invite.html` | Você foi convidado para o Lead Flow |
   | Magic Link | `magic_link.html` | Seu link de acesso |
   | Reset Password | `recovery.html` | Redefinir sua senha |
   | Change Email Address | `email_change.html` | Confirme a troca de e-mail |
   | Reauthentication | `reauthentication.html` | Seu código de verificação |

   Os modelos são editados em `src/lib/email-templates/*.tsx`; depois de mudar,
   rode `npm run emails` para regerar o HTML.
6. **SMTP próprio (recomendado)** — o envio padrão do Supabase tem limite baixo
   por hora. Em Authentication → SMTP Settings, configure um provedor (ex.: Resend,
   com o domínio `veazzy.site` verificado) e remetente `noreply@veazzy.site`.
7. **Login com Google** (opcional) — Authentication → Providers → Google, com
   Client ID/Secret do Google Cloud. No Google, a URL autorizada de retorno é
   `https://<ref-do-projeto>.supabase.co/auth/v1/callback`.
8. **Chaves** — Project Settings → API Keys: URL do projeto, chave publishable
   (`sb_publishable_…` ou anon) e chave secreta/service_role.

## 2. Vercel

1. New Project → importar o repositório `agency-ops-os` do GitHub.
   Framework: "Other" (ou o detectado). Build Command: `npm run build`.
   Não precisa definir Output Directory: o Nitro gera `.vercel/output` sozinho.
2. Environment Variables (Production e Preview) — lista completa em `.env.example`:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
   `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `PUBLIC_SITE_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_TOKEN`,
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
   As variáveis `VITE_*` entram no build: depois de mudá-las, faça um novo deploy.
3. Deploy. Teste pelo endereço `*.vercel.app` antes de mexer no domínio.

## 3. Domínio (Hostinger → Vercel)

1. Vercel → Project → Settings → Domains → adicionar `leadflow.veazzy.site`.
2. Hostinger → Domínios → `veazzy.site` → DNS:
   - apagar o registro **A** `leadflow` → `185.158.133.1` (servidor do Lovable);
   - criar **CNAME** `leadflow` → valor mostrado pela Vercel (normalmente
     `cname.vercel-dns.com`).
3. Aguardar a Vercel marcar o domínio como válido (minutos, até algumas horas).
4. Atualizar no Supabase a Site URL (passo 1.4) se ainda não estiver no domínio final.

## 4. Depois de no ar

- **WhatsApp**: reconectar cada número em Configurações (as URLs de webhook mudam
  de servidor e levam um código de segurança novo).
- **Asaas**: cadastrar o webhook `https://leadflow.veazzy.site/api/public/billing/webhooks/asaas`
  com o mesmo token de `ASAAS_WEBHOOK_TOKEN`.
- **Dados antigos**: o projeto novo começa vazio. Para levar usuários, leads e
  arquivos do banco anterior é preciso acesso a ele (exportação com `pg_dump` +
  cópia do Storage).

## Desenvolvimento local

```
cp .env.example .env   # preencher
npm install
npm run dev            # http://localhost:8080
```
Build igual ao da Vercel: `NITRO_PRESET=vercel npm run build`.

## 4. Avisos do FlowClean ao higienizador (Web Push)

O higienizador recebe um aviso ao ser escalado/remarcado e lembretes 1 dia, 2 horas
e 30 minutos antes do serviço. Ele ativa os avisos no próprio painel (botão
"Ativar avisos de serviço"). No iPhone é preciso instalar o app na Tela de Início.

1. As chaves `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT` precisam estar
   na Vercel (veja `.env.example`).
2. Crie a variável `CRON_SECRET` na Vercel (texto longo e aleatório) e faça um novo deploy.
3. Rode `supabase/migrations/20261201130000_flowclean_reminders.sql` (ou `db push`).
4. Abra `supabase/cron/flowclean-lembretes.sql`, troque `COLE_AQUI_O_CRON_SECRET` pelo valor
   da `CRON_SECRET` e rode no SQL Editor do Supabase. Isso agenda a chamada a cada 5 minutos
   para `/api/public/flowclean/reminders`.
