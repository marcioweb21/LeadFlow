# Plano de Implementação - Agenda Comercial Parte 4

Este plano detalha a implementação da **Operação SDR, tarefas e resultados das reuniões**, integrando ações diárias, automação de lembretes, gestão de no-show e formulários de resultado.

## Alterações Visuais e de Texto
- Atualizar `src/routes/index.tsx` para refletir os requisitos da Parte 4 no bloco de texto oculto.

## Backend (Server Functions & Logic)

### 1. Gestão de Tarefas e Lembretes
- **Arquivo**: `src/lib/scheduling.server.ts`
- **Ação**: Refatorar `rebuildMeetingTasks` para incluir:
  - "Confirmar reunião" (D-1 ou D-0 cedo).
  - "Enviar lembrete" (H-3 ou H-2).
  - "Confirmar presença" (H-1 ou H-0.5).
  - "Registrar resultado" (Logo após o término da reunião).
- Garantir que no reagendamento todas as tarefas futuras pendentes sejam recalculadas.

### 2. Ações de Hoje (Today Actions)
- **Arquivo**: `src/lib/agenda.functions.ts`
- **Ação**: Criar `listTodayActions` para buscar tarefas e reuniões críticas do dia (🔴 Confirmar, 🟡 Lembrete, 🔵 Contato).

### 3. Resultados e No-Show
- **Arquivo**: `src/lib/agenda.functions.ts`
- **Ação**: 
  - Criar `markMeetingNoShow`: Atualiza status, registra na timeline, cria tarefa de acompanhamento.
  - Criar `saveMeetingResult`: Salva resultado, observações, valor da oportunidade, registra timeline e atualiza etapa do funil se houver regra.

### 4. Responsável
- **Arquivo**: `src/lib/scheduling.functions.ts`
- **Ação**: Criar `updateMeetingAssignee`: Atualiza responsável da reunião, do lead (opcional), registra timeline e atualiza tarefas vinculadas.

## Frontend (Componentes UI)

### 1. Seção "Ações de Hoje"
- **Arquivo**: `src/components/agenda/agenda-view.tsx`
- **Ação**: Adicionar uma barra lateral ou seção superior com a lista de ações críticas do dia.

### 2. Drawer de Reunião (MeetingDrawer)
- **Arquivo**: `src/components/agenda/agenda-view.tsx` (onde reside o componente)
- **Ação**:
  - Adicionar botão "Marcar como no-show".
  - Adicionar botão "Marcar como realizada" que abre o formulário de resultado.
  - Implementar o formulário de resultado (Select com opções, Textarea de obs, Input de valor).
  - Adicionar seletor de responsável diretamente no drawer.

### 3. Integração CRM
- Garantir que clicar em "Abrir lead" em qualquer ação da agenda abra o `LeadDrawer` corretamente.

## Detalhes Técnicos
- Utilizar `btree_gist` para garantir que reagendamentos respeitem a disponibilidade real sem conflitos.
- As tarefas serão do tipo `confirm`, `reminder`, `presence` e `result`.
- O status `no_show` e `completed` devem disparar as regras de conversão Meta se configuradas.
