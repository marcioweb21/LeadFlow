# Voltar ao construtor de quiz antigo + refatorar o tracking Meta

## Parte 1 — Construtor de formulários (versão anterior)

Restaurar o editor clássico de perguntas (`/quizzes/:id`) que existia antes das mudanças de hoje, removendo o redirecionamento para o Funnel Builder visual. A base de dados antiga (perguntas, opções, lógica) continua intacta, então nada é perdido.

O que o editor restaurado terá:

- Lista vertical de perguntas com tipos (texto, escolha única, múltipla, e-mail, telefone, conteúdo/texto rico).
- **Lógica de destino por resposta**: em cada opção, escolher para qual pergunta o lead vai ("próxima" por padrão, ou uma pergunta específica, ou "finalizar").
- **Desfecho condicional no final**: para cada opção da última pergunta é possível escolher entre:
  - liberar o calendário de agendamento (escolhendo qual agenda), ou
  - mostrar uma mensagem final personalizada (texto rico editável).
- Aba de agendamento com agenda padrão, título e subtítulo (como antes).

A página pública `/q/:slug` passa a renderizar o formato clássico (uma pergunta por tela, layout atual já aprovado), respeitando os saltos configurados e o desfecho final (calendário ou mensagem).

O Funnel Builder visual deixa de ser a porta de entrada; a rota do editor visual é removida do menu.

## Parte 2 — Telefone com DDI e bandeira

Novo campo de telefone único, usado no formulário público e nos cadastros de lead: seletor de país com bandeira + DDI, padrão Brasil (+55), máscara conforme o país e armazenamento sempre em formato internacional.

## Parte 3 — Arquitetura de tracking Meta

Separação em quatro camadas, com regra dura: **META TRACKING ≠ CRM ANALYTICS**.

1. **Integração (Configurações → Integrações → Meta Ads)** — apenas a conexão: Pixel ID, Access Token (somente no servidor), Test Event Code e status. Texto explicativo: "Esta integração conecta o CRM à Meta. O tracking é configurado individualmente em formulários, landing pages e pipelines. O Pixel não é carregado automaticamente na navegação administrativa do CRM."
2. **Aquisição (páginas públicas)** — cada formulário/quiz e a landing page ganham uma seção "Tracking e conversões": ativar/desativar Meta, escolher a integração e quais eventos enviar (PageView, ViewContent, Lead, Contact). Sem ativação explícita, nenhum pixel é carregado.
3. **Comercial (pipeline)** — em Pipeline → Configurações, nova aba "Eventos de conversão": escolher a integração e, por etapa, o evento Meta (Nenhum por padrão; opções Lead, Contact, QualifiedLead, Schedule, Purchase). Texto de apoio por etapa conforme a seleção. Purchase usa o valor real do negócio, em BRL.
4. **Analytics interno** — eventos de uso do CRM (pipeline_opened, stage_changed, automation_created, etc.) ficam apenas no banco, nunca vão para a Meta.

Garantias:

- Nenhuma inicialização de Pixel no painel administrativo (root/layout/rotas autenticadas). Cliques administrativos nunca viram conversão; nada de listeners globais de clique.
- `Lead` só dispara após o lead ser efetivamente criado no banco; erro de validação, abandono ou clique duplo não geram evento.
- Mesma conversão = mesmo `event_id` no navegador e no servidor (deduplicação Pixel + CAPI).
- Idempotência no banco: uma conversão por lead + etapa + evento; voltar para a mesma etapa não duplica. Status PENDING/SENT/FAILED/CANCELLED, com resposta da Meta registrada.
- Movimentação manual e automática (automações, follow-ups, regras) usam o mesmo mecanismo central de disparo.
- Schedule vinculado ao agendamento realmente criado/confirmado; remarcar ou cancelar não gera nova conversão.
- Access Token nunca trafega para o frontend.

Observabilidade: dentro do lead, seção "Eventos de conversão" (evento, etapa, data, valor, status, event_id); no formulário, histórico do evento Lead.

## Detalhes técnicos

- Banco: tabela `pipeline_stages` ganha `meta_event`; `pipelines` e `quizzes` ganham referência opcional à integração Meta e flags de eventos; `conversions` passa a guardar `event_name`, `event_id`, `status`, `provider_response`, `sent_at`, com índice único por (lead, etapa, evento) para idempotência.
- Backend: camada única `src/lib/meta.server.ts` (montagem de payload + envio CAPI + registro), chamada por `src/lib/pipelines/move.server.ts` (fonte única de mudança de etapa), pelo envio de formulário e pelo agendamento.
- Frontend público: hook de pixel passa a exigir configuração explícita do ativo; `getSitePixelId` deixa de ser um pixel global implícito.
- `src/lib/conversions.server.ts` é generalizado de "venda" para "conversão configurada por etapa", preservando o comportamento atual de Purchase.

## Ordem de execução

1. Restaurar editor clássico + lógica de salto + desfecho final (calendário/mensagem).
2. Campo de telefone com bandeira/DDI.
3. Migração de banco do tracking.
4. Camada central de conversões + configuração por pipeline e por formulário.
5. Limpeza do pixel global e verificação dos 21 cenários de teste.
