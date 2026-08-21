# Plano de Implementação: Finalização do Lead Detail Drawer v2

Este plano detalha as etapas para concluir o redesenho e a funcionalidade do painel lateral de detalhes do lead (Lead Drawer), garantindo uma interface premium, ações fixas e integração completa com o CRM.

## Mudanças Propostas

### UI Architect (🎨)
- **Estrutura de Scroll Independente**: Garantir que o Header e o Footer do drawer sejam fixos (`shrink-0`), enquanto o conteúdo central (`TabsContent`) seja rolável.
- **Header Premium**: Adicionar botões funcionais para Expandir, Menu (Dropdown) e Fechar. Exibir iniciais do lead em um avatar circular.
- **Footer de Ações**: Implementar botões fixos na parte inferior:
  - **WhatsApp**: Integrado com o componente `WhatsappButton`.
  - **Ligar**: Link `tel:` usando o número do lead.
  - **Tarefa**: Abrir modal de criação de tarefa rápida.
  - **Agenda**: Atalho para o fluxo de agendamento (visualização futura).
  - **Desqualificar**: Botão de destaque para o fluxo de perda.
- **Edição Inline**: Permitir a edição de campos básicos (Nome, Empresa, E-mail, etc.) diretamente no drawer.

### Supabase Engineer (🗄️)
- **Fluxo de Desqualificação**: Garantir que a movimentação para a etapa "Perdido" solicite um motivo de perda (`loss_reasons`) e registre a atividade.
- **Gestão de Tarefas**: Utilizar a função `createTask` para adicionar novas pendências diretamente do drawer.

### Auditoria de Código (🔍)
- **Isolamento de Workspace**: Validar que todas as operações (tarefas, notas, estágios) respeitem o `organization_id` do usuário logado.
- **Performance**: Evitar re-renderizações desnecessárias ao usar TanStack Query para invalidar apenas os dados relevantes após ações.

## Detalhes Técnicos

- **Componente**: `src/components/lead-drawer.tsx`.
- **Integrações**: Reutilizar `moveLeadStage`, `createTask`, `addLeadNote` e `setAppointmentStatus` de `src/lib/crm.functions.ts` e `src/lib/scheduling.functions.ts`.
- **Estilos**: Tailwind CSS com tokens semânticos (`border-border`, `bg-card`, `text-muted-foreground`).

## Passos de Execução

1. Limpar e estruturar o layout base do `LeadDrawer` com flexbox (header, tabs, footer).
2. Implementar `TaskDialog` e `LossReasonDialog` dentro do drawer.
3. Vincular ações dos botões do footer às mutations correspondentes.
4. Adicionar lógica de edição rápida nos campos do resumo.
5. Validar o fluxo completo: Ação -> Update Cache -> UI Feedback.
