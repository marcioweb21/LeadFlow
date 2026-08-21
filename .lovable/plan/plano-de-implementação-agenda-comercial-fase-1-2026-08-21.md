# Plano de Implementação: Agenda Comercial (Fase 1)

Este plano detalha a criação da nova área de Agenda Comercial integrada ao sistema LeadFlow, focada em visualização operacional de reuniões, sem alterar as funcionalidades existentes de CRM ou automação.

## Domínios Afetados
- **UI**: Novo componente de Agenda Semanal, Cards de Reunião e filtros.
- **Navegação**: Adição do item "Agenda" ao menu lateral.
- **Dados**: Integração com a tabela de reuniões/agendamentos existente.

## Etapas de Implementação

### 1. Preparação da Interface e Navegação
- Adicionar "Agenda" ao `AppShell` (menu lateral).
- Criar a rota protegida `src/routes/_authenticated/agenda.tsx`.

### 2. Cabeçalho e Filtros
- Implementar cabeçalho com título, subtítulo e controles de período (Hoje, Semana, Próxima, Voltar/Avançar).
- Criar a `AgendaToolbar` com filtros:
  - Responsável (SDR, Closer, Todos).
  - Status (Agendada, Confirmada, Realizada, No-show, etc.).
  - Tipo de Reunião (Comercial, Diagnóstico, Apresentação, Follow-up).
  - Funil e Origem.
  - Switch "Minhas Reuniões".

### 3. Visualização Semanal (Desktop/Tablet)
- Desenvolver a grade horária semanal.
- Mapear reuniões do banco de dados para os slots de tempo correspondentes.
- Criar o componente `AgendaMeetingCard`:
  - Horário e Nome do Lead.
  - Empresa, Origem e Link (se disponíveis).
  - Badge de Status e Responsável.

### 4. Visualização Mobile
- Adaptar a visualização para uma lista cronológica simples para melhor usabilidade em telas pequenas.

### 5. Lógica de Acesso e Dados
- Garantir isolamento por workspace (via RLS existente).
- Filtrar reuniões baseado no papel do usuário (Gestores vs SDR/Closer).

## Detalhes Técnicos
- **Componentes**: Utilizar Tailwind CSS para a grade da agenda e Shadcn UI para filtros e badges.
- **Estado**: Gerenciar filtros e navegação de data via URL ou estado local do TanStack Router.
- **Performance**: Utilizar `useSuspenseQuery` para carregar as reuniões do período selecionado.
