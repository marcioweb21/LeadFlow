# Plano de Implementação: Agenda Comercial — Parte 2

Este plano detalha a implementação do Drawer de Reunião e a integração com o Lead Drawer existente, permitindo uma gestão completa do lead a partir da agenda.

## Alterações de Interface (UI)

- **AgendaView (`src/components/agenda/agenda-view.tsx`)**:
  - Adicionar estado para o drawer de reunião (`selectedMeeting`).
  - Atualizar o `AgendaMeetingCard` para ser clicável e abrir o drawer.
  - Implementar o componente `MeetingDrawer` dentro de `AgendaView`.

- **MeetingDrawer**:
  - Exibir informações detalhadas do lead (Nome, WhatsApp, Empresa, Instagram, etc.).
  - Exibir informações da reunião (Data, Horário, Duração, Tipo, Responsável, Status, Link).
  - Implementar ações rápidas: Confirmar, Entrar em contato, Reagendar, Realizada, No-show, Cancelar.
  - Exibir tarefas pendentes, lembretes e última interação.
  - Adicionar botão "Abrir Lead" para invocar o `LeadDrawer` existente.

- **Navegação**:
  - Fluxo: Agenda -> Drawer Reunião -> Abrir Lead (LeadDrawer).
  - Garantir que ao fechar o `LeadDrawer`, o usuário retorne ao `MeetingDrawer`.

## Detalhes Técnicos

- **LeadDrawer (`src/components/lead-drawer.tsx`)**:
  - Utilizar o componente já existente para evitar duplicação de lógica.
  - O `LeadDrawer` já possui abas de Resumo, Quiz, Atividades, Timeline e Marketing, atendendo aos requisitos.

- **Integração de Dados**:
  - As informações serão carregadas a partir da API `listAgendaAppointments` e `getLead` já implementadas.
  - Ações como "Confirmar" ou "Reagendar" usarão as server functions `setAppointmentStatus` e `rescheduleMeeting`.

- **UX/Responsividade**:
  - O drawer será lateral direito (Sheet) para manter o contexto da agenda ao fundo.
  - Filtros e período da agenda serão preservados durante a navegação.

## User-facing Changes

- Ao clicar em qualquer reunião na agenda, um painel lateral se abrirá com todos os detalhes.
- A partir deste painel, será possível gerenciar a reunião ou abrir o perfil completo do lead no CRM.
- Atalhos rápidos para WhatsApp e link da reunião estarão disponíveis.
