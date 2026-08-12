# Plataforma Comercial para Agências — Fase 1 + 2

Primeira entrega: núcleo multi-tenant (auth, organização, usuários, leads/CRM, pipeline inteligente) e o módulo de quizzes (builder, lógica condicional, score, publicação e captura pública), com dados de demonstração por organização.

## O que será entregue

### Backend (Lovable Cloud)
- Autenticação por e-mail/senha, com criação de organização no primeiro acesso.
- Isolamento total por organização: cada usuário só enxerga os dados da sua agência.
- Papéis: Administrador, Gestor, SDR, Visualizador (tabela de papéis separada, sem risco de escalonamento de privilégio).
- Tabelas desta fase: organizations, team_members, user_roles, pipelines, pipeline_stages, leads, activities (timeline), tasks, loss_reasons, quizzes, quiz_questions, quiz_options, quiz_submissions, quiz_answers, tracking/utm no lead.
- Dados demo inseridos junto com a organização, marcados com sinalizador `is_demo` e removíveis por um botão "Limpar dados de demonstração".

### Aplicação (layout)
- Sidebar fixa recolhível: Dashboard, Leads, Pipeline, Tarefas, Quizzes, Configurações (itens das fases seguintes aparecem desabilitados com aviso "em breve").
- Rodapé da sidebar com usuário, organização e sair. Header limpo com busca e período.
- Visual B2B premium: fundo claro, bordas sutis, cantos levemente arredondados, sombras suaves, tipografia moderna, ícones minimalistas, espaçamento generoso.
- Mobile: sidebar vira menu, pipeline com rolagem horizontal, cards compactos.

### Dashboard
- Filtro de período (hoje, 7, 30, 90 dias, personalizado).
- Cards: novos leads, leads qualificados, agendados, propostas, ganhos, receita, taxa de agendamento, taxa de fechamento — com comparação ao período anterior.
- Bloco "Atividades de hoje": atrasadas, para agora, para hoje, reuniões — cada item clicável leva à lista filtrada.
- Bloco "Próximas ações": leads prioritários com a ação, o prazo e botões de concluir/abrir lead.
- Gráficos enxutos: evolução de leads por dia e funil de conversão.

### Leads / CRM
- Tabela com busca, filtros (etapa, responsável, origem, quiz, período, status), ordenação e paginação.
- Ações em linha: mudar etapa, mudar responsável, criar tarefa, abrir lead.
- Perfil do lead em drawer: dados de contato, empresa, origem e todos os UTMs/click IDs, respostas do quiz, timeline cronológica e bloco destacado "Próxima ação" com concluir/adiar/editar.

### Pipeline inteligente
- Kanban com arrastar e soltar entre as etapas padrão (Entrada, Em contato, Qualificado, Agendado, Confirmado, Reunião realizada, Proposta, Negociação, Ganho, Perdido, No-show).
- Cards inteligentes: nome, empresa, etiqueta de etapa, contexto temporal ("quiz concluído há 12 min"), próxima ação com prazo e botão de ação direta.
- Motor de prioridade: atrasado, agora, hoje, próximo — com destaque de cor e ordenação por urgência.
- Mover para Ganho pede valor/data; mover para Perdido exige motivo.
- Configurações da pipeline: criar/editar/reordenar etapas e cores.

### Tarefas
- Central agrupada em atrasadas, agora, hoje, próximas, com filtros (todas, hoje, amanhã, atrasadas, concluídas, minhas) e ações concluir/adiar/abrir lead.
- Tarefas criadas automaticamente quando um lead entra em Entrada (contatar) e nas mudanças de etapa relevantes, sem duplicar.

### Quizzes (Fase 2)
- Lista de quizzes com criar, editar, duplicar, publicar/despublicar, copiar URL e pré-visualizar.
- Editor de perguntas por arrastar e soltar: título, texto, imagem, múltipla escolha, seleção múltipla, campo de texto, nome, WhatsApp, e-mail, empresa, Instagram, número, faturamento, slider, botão, separador. Cada campo com obrigatório, placeholder, descrição, ordem, valor interno e pontuação.
- Lógica condicional visual: SE (uma ou mais condições) ENTÃO mostrar/pular pergunta.
- Qualificação por score com faixas configuráveis (não qualificado, potencial, altamente qualificado) e etapa inicial por faixa.
- Página pública `/q/{slug}`: uma pergunta por vez, captura de UTMs e click IDs da URL, criação/atualização do lead (deduplicação por WhatsApp/e-mail), cálculo de score, entrada na pipeline, registro na timeline e criação da tarefa do SDR.
- Tela de publicação com link público, cópia rápida e instruções de uso.

## Detalhes técnicos
- TanStack Start + React + TypeScript + Tailwind, dados via TanStack Query e server functions.
- Lovable Cloud (Postgres) com Row Level Security em todas as tabelas, escopo por `organization_id` via função security-definer, e grants explícitos por tabela.
- Código modular: `src/modules/{crm,pipeline,quiz,tasks,dashboard}` com camadas de UI, serviços e tipos separadas; motores de automação e tracking isolados para receberem as fases seguintes.
- Design tokens semânticos em `src/styles.css`; nenhuma cor fixa nos componentes.
- Página pública do quiz sem autenticação, com escrita apenas através de server function validada.

## Fora desta entrega (fases seguintes)
Agendamento próprio e página pública de agenda, calendário, lembretes D-1/H-3/H-30, automações configuráveis por etapa, tracking server-side (Meta/Google/TikTok CAPI), log de eventos, analytics de aquisição (CAC/ROAS) e notificações. A arquitetura já prevê os pontos de extensão.
