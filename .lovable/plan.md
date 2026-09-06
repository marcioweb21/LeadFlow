# Lead Flow como SaaS multi-tenant

O sistema já é multi-workspace: existe `organizations`, `workspace_members` e regras de acesso por workspace no banco. O que falta é (a) travar 1 usuário = 1 workspace, (b) criar a camada de administração da plataforma, (c) convites e assinaturas. Nada existente será apagado.

## O que muda para quem usa hoje

- Cada pessoa passa a pertencer a **um único** workspace. O seletor de workspace some da barra lateral.
- Quem ainda não tem workspace cria o seu no primeiro acesso e vira o dono.
- O dono passa a poder convidar a equipe por e-mail e excluir o próprio workspace (com confirmação digitando o nome).
- Uma área nova em `/admin`, separada e visualmente distinta, só para a administração do Lead Flow.

## Fase 1 — Regra 1 usuário = 1 workspace (banco)

- Consolidar quem hoje tem mais de uma associação: manter a associação do workspace ativo do perfil, marcar as demais como `revoked` (nada é apagado).
- Índice único em `workspace_members(user_id)` para associações ativas.
- Gatilho que impede criar uma segunda associação ativa e impede que o `organization_id` do perfil aponte para um workspace do qual a pessoa não é membro (já existe parcialmente).
- Todo dado existente permanece ligado ao seu `organization_id` atual.

## Fase 2 — Plataforma (novas tabelas)

- `platform_admins` (user_id, role) — quem enxerga tudo.
- `plans` (nome, preço, ciclo, limites, status).
- `subscriptions` (workspace, plano, status trial/active/past_due/suspended/canceled, período, trial, cancelamento).
- `workspace_invitations` (workspace, e-mail, papel, token, status, expira em).
- Função `is_platform_admin()` e políticas de leitura global para essa função nas tabelas de workspace; tudo o mais continua restrito ao próprio workspace.
- Índices em `organization_id` nas tabelas de maior volume (leads, activities, tasks, appointments, finance_entries, whatsapp_messages).

## Fase 3 — Backend

- `org.functions.ts`: remover `switchWorkspace`; `createWorkspace` passa a recusar quem já tem workspace ("Você já possui um workspace associado à sua conta."); `getWorkspace` deixa de devolver lista de workspaces.
- Novo `invitations.functions.ts`: criar, listar, revogar e aceitar convite. Aceitar bloqueia quem já tem workspace.
- Novo `workspace-admin.functions.ts`: excluir workspace (apenas dono ou admin da plataforma), com exclusão em cascata dos dados do workspace.
- Novo `platform.functions.ts` protegido por middleware `requirePlatformAdmin`: visão geral, clientes, workspaces, assinaturas, planos e financeiro — todos calculados a partir de dados reais, retornando "Dados insuficientes" quando não houver base.

## Fase 4 — Frontend

- Barra lateral: remover o seletor de workspace (`workspace-switcher.tsx` deixa de ser usado na área do cliente).
- Tela de onboarding para quem não tem workspace: criar workspace ou aceitar convite.
- Configurações → Time: convites por e-mail, e zona de perigo com exclusão do workspace confirmada pelo nome.
- Nova área `/admin` com layout próprio (Visão Geral, Clientes, Workspaces, Assinaturas, Financeiro, Planos, Configurações), filtros de período (hoje, 7, 30, 90 dias, 12 meses, personalizado) e bloqueio de acesso para quem não é admin da plataforma.
- Ao sair, limpar cache e dados do workspace.

## Fase 5 — Verificação

Rodar os testes de isolamento descritos (acesso cruzado, troca de `organization_id`, criação de segundo workspace, acesso a `/admin`) direto contra o banco com dois usuários de teste, e revisar o linter de segurança.

## Observações

- A exclusão de workspace é definitiva; será protegida por confirmação por nome.
- Faturamento fica com a estrutura pronta, sem gateway de pagamento e sem números inventados.
- A entrega será feita em fases, aplicando as mudanças de banco antes das telas.
