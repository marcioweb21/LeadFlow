# Lead Flow Business + Clientes Veazzy

Evolução incremental do Lead Flow atual: uma camada de configuração por workspace,
sem duplicar o sistema e sem alterar a experiência das contas Agency.

## O que muda para o usuário

**Dois tipos de conta na mesma plataforma**
- `Agency` (padrão, tudo continua igual).
- `Business` (novo): menu, textos e painel inicial com linguagem empresarial genérica,
  servindo qualquer segmento (clínica, floricultura, hotel, loja, consultoria...).

**Clientes Veazzy (área administrativa)**
- Nova aba "Clientes Veazzy" no painel administrativo, ao lado de Assinantes e Contas de teste.
- Botão "+ Criar Cliente Veazzy" com: empresa, responsável, e-mail, telefone, segmento,
  workspace, tipo de acesso, status, início, término (opcional) e observações internas.
- Ao criar: o workspace nasce como Business, recebe a marcação de Cliente Veazzy e passa
  a aparecer na lista com a etiqueta verde.
- Indicadores no topo: total, ativos, suspensos e expirados; tabela com empresa, responsável,
  segmento, status, tipo de acesso, criado em e ações (suspender, reativar, encerrar, editar prazo).
- Filtros nas listas de contas: tipo (todos/Agency/Business), origem (Cliente Veazzy /
  assinante / conta de teste) e situação.

**Etiqueta e aviso de acesso**
- Etiqueta verde "CLIENTE VEAZZY" nas listas de workspaces, usuários e detalhes da conta,
  visualmente distinta de conta de teste.
- Cliente Veazzy nunca vê "14 dias restantes". Vê "🟢 CLIENTE VEAZZY — 30 dias — Acesso Cliente
  Oficial Veazzy", ou apenas "Acesso Cliente Oficial Veazzy" quando não há prazo.
- Bloqueio ao expirar/suspender continua existindo, com texto próprio de acesso oficial.

**Menu Business**
Início, Clientes / Vendas (Dashboard, CRM, Conversas, Formulários, Agendamentos, Pipeline,
Agenda) / Operação (Tarefas, Calendário, Automações, Integrações) / Gestão (Visão do Negócio,
Equipe, Produtos e Serviços, Contratos, Metas) / Financeiro (as telas atuais) / Sistema
(Configurações). Mesmas páginas já existentes, apenas agrupadas e renomeadas.

**Produtos e Serviços (novo módulo)**
Cadastro simples com nome, tipo (produto/serviço), categoria, código, preço, custo, descrição,
status e imagem — reaproveitando o cadastro de serviços que já existe, ampliado. Fica disponível
para uso futuro em propostas, contratos e financeiro.

**Início Business**
Painel com números reais do workspace: novos leads, negociações abertas, agendamentos, tarefas
pendentes, vendas do mês, a receber; funil com as etapas configuradas; próximos compromissos;
atividades recentes.

**Primeiro acesso Business**
Passo único "Vamos configurar seu negócio": escolha do segmento e oferta de um modelo de pipeline
(ex.: Floricultura, Arborização, Clínica) que o gestor pode aceitar ou pular. A escolha só sugere
configuração, nunca limita recursos.

## Campos e pipeline personalizáveis

O CRM Business permite criar, renomear, reordenar, ocultar, tornar obrigatório e excluir campos
(texto, texto longo, número, moeda, data, data e hora, telefone, e-mail, URL, seleção única,
seleção múltipla, caixa de seleção). Pipelines e etapas continuam configuráveis (criar, editar,
duplicar, excluir, reordenar, cor, responsáveis) — sem limites artificiais por segmento.

## Detalhes técnicos

- Banco: em `organizations`, novos campos `workspace_type` ('agency' | 'business', padrão 'agency'),
  `is_veazzy_client`, `segment`, `veazzy_access_started_at`, `veazzy_access_expires_at`,
  `veazzy_notes`, `onboarding_completed_at`. Nenhum dado existente é alterado.
- Nova tabela `veazzy_clients` (empresa, responsável, e-mail, telefone, segmento, tipo de acesso,
  status, datas, observações, `organization_id`) com GRANTs, RLS e acesso restrito a platform admins.
- Novas tabelas `crm_custom_fields` e `crm_field_values` escopadas por `organization_id`, no mesmo
  padrão já usado em `client_custom_fields`; RLS por workspace.
- `products` (produtos e serviços) escopada por `organization_id`, RLS por workspace, GRANTs padrão.
- `src/lib/workspace-type.ts`: helper client-safe com o tipo do workspace, dicionário de termos e
  a definição do menu Business; `getMyAccess` passa a devolver `workspaceType` e `isVeazzyClient`.
- `app-shell.tsx` escolhe a lista de grupos conforme o tipo — sem duplicar o componente.
- `trial-gate.tsx` passa a distinguir teste x acesso oficial Veazzy no aviso e no bloqueio.
- `src/lib/veazzy.functions.ts`: server functions protegidas por platform admin para criar, listar,
  filtrar, suspender, reativar e ajustar prazo dos Clientes Veazzy.
- Novas rotas: `admin.veazzy-clients.tsx`, `_authenticated/produtos.tsx`; `inicio.tsx` ganha a
  variante Business a partir de `getHomeOverview` já existente.
- Isolamento: tudo continua filtrado por `organization_id`; Cliente Veazzy não acessa `/admin`
  nem altera a própria classificação.

## Entrega em etapas

1. Base de dados + camada de tipo de workspace + etiqueta e aviso de acesso.
2. Admin: área Clientes Veazzy, indicadores, tabela, criação e filtros de contas.
3. Menu Business, Início Business e onboarding de segmento.
4. Produtos e Serviços + campos personalizados do CRM Business + modelos de pipeline.
