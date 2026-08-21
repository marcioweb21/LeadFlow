# Plano de Implementação: Agenda Comercial — Parte 3 (Reagendamento e Disponibilidade Real)

Este plano detalha a implementação do sistema robusto de disponibilidade, reagendamento com drag-and-drop e janela móvel configurável na Agenda Comercial, integrando com a infraestrutura existente do CRM.

## 1. Infraestrutura de Disponibilidade (Backend)

*   **Lógica de Disponibilidade por Responsável**:
    *   Expandir `src/lib/booking.server.ts` para suportar consultas de disponibilidade filtradas por `owner_id`.
    *   Adaptar `computeDay` para considerar a agenda de um responsável específico caso solicitado.
*   **Janela Móvel e Expansão**:
    *   Garantir que as configurações de `window_days`, `max_window_days`, e `auto_expand` da tabela `calendars` sejam aplicadas corretamente em tempo real.
*   **Duração Configurável**:
    *   Permitir que o tempo de duração da reunião seja passado dinamicamente no reagendamento (15, 30, 45, 60 min).

## 2. Reagendamento Avançado

*   **Lógica de Reagendamento (Slot Release)**:
    *   Aprimorar `rescheduleMeeting` (ou `rescheduleAppointment`) para garantir que o slot anterior seja liberado atatomicamente no banco de dados (trava de exclusão mútua do Postgres).
*   **Timeline e Tarefas**:
    *   Registrar o log detalhado: "Reunião reagendada de DD/MM às HH:MM para DD/MM às HH:MM".
    *   Recalcular automaticamente prazos de tarefas e lembretes vinculados à nova data.

## 3. Interface da Agenda (Frontend)

*   **Seletor de Reagendamento**:
    *   No `MeetingDrawer`, atualizar o popover de reagendamento para um formulário completo que permita escolher: Nova Data, Novo Horário (buscado via API de slots livres), Novo Responsável e Nova Duração.
*   **Drag and Drop**:
    *   Implementar suporte a arrastar cards de reunião na grade semanal usando `dnd-kit` ou similar.
    *   Ao soltar em um novo slot, abrir modal de confirmação exibindo o "De -> Para".
*   **Feedback Instantâneo**:
    *   Atualizar a grade da agenda imediatamente após a confirmação do reagendamento via invalidação estratégica de cache do TanStack Query.

## Detalhes Técnicos

*   **Entidade**: Utilizar `appointments` e `calendars` existentes.
*   **Conflitos**: Manter a trava `btree_gist` no Postgres para evitar *double booking* no nível do banco.
*   **UX**: Adicionar skeleton states durante o cálculo de disponibilidade no seletor de horários.

---
*A implementação seguirá os padrões de UI do LeadFlow (Plus Jakarta Sans, tokens semânticos, dark mode).*
