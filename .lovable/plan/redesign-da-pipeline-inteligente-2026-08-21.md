# Redesign da Pipeline Inteligente

Aplicar o visual do mockup à página da Pipeline (CRM), mantendo toda a lógica atual (drag & drop, drawer do lead, eventos Meta, exclusão e edição de valor). Nenhuma página nova será criada.

## O que muda na tela

**Cabeçalho da página**
- Título "Pipeline Inteligente" com subtítulo "Acompanhe seus leads e mova pelas etapas do funil".
- Barra de ferramentas alinhada à direita: campo "Buscar lead...", filtro "Responsável", filtro "Todas as etapas", botão "Mais filtros" e menu "..." (ações extras).
- Segunda linha à direita: seletor "Visão: Todos" e o botão de engrenagem que já abre a configuração de eventos Meta do funil.

**Colunas**
- Cabeçalho com bolinha colorida da etapa, nome, contador em pílula e o total em R$ sempre visível (inclusive R$ 0,00).
- Fundo neutro mais claro, largura fixa, rolagem horizontal, estado "Vazio" centralizado.

**Cards de lead**
- Barra colorida na borda esquerda indicando o status (Desqualificado / Nurture / Morno / Quente).
- Nome em destaque, origem em texto pequeno abaixo (FB, Quiz, etc.).
- Linha de badges: status colorido + "Score N".
- Bloco "Responsável" com avatar e nome do dono do lead.
- Bloco contextual conforme a etapa: "Próxima ação" com ícone e marcador "Atrasado" em vermelho; "Reunião" com data/hora quando existir; "Resultado" quando a etapa for de pós-reunião.
- Menu "..." no canto superior direito reunindo as ações que hoje ficam soltas no card (excluir, editar valor, WhatsApp), deixando o card mais limpo.
- Clique no card continua abrindo o drawer de detalhes.

**Rodapé fixo**
- Legenda de status (bolinhas + rótulos) à esquerda e legenda de responsáveis (avatares empilhados + "Outros") à direita.

## Filtros

Os filtros da barra superior operam sobre os leads já carregados no cliente (busca por nome/empresa, responsável, etapa), sem chamadas extras ao servidor.

## Detalhes técnicos

- `src/routes/_authenticated/pipeline.tsx`: reescrita da camada de apresentação; a mutação `moveLeadStage` e o `LeadDrawer` permanecem iguais.
- Novos componentes de apresentação: `pipeline-toolbar`, `pipeline-column`, `pipeline-card`, `pipeline-legend` em `src/components/pipeline/`.
- `listLeads` (`src/lib/crm.functions.ts`) passa a trazer também o nome e avatar do responsável via join com `profiles`, hoje ausente no retorno — necessário para o bloco "Responsável" e para o rodapé de avatares.
- Cores de status e etapas continuam vindo de `src/lib/pipeline-config.ts`; qualquer tom novo entra como token semântico em `src/styles.css` (sem cores hard-coded).
- Layout mobile-first: em telas pequenas as colunas viram rolagem horizontal compacta e a barra de filtros colapsa em um botão único.
