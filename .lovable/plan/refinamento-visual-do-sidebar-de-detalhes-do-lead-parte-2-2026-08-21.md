# Refinamento Visual do Sidebar de Detalhes do Lead - Parte 2

Este plano foca no ajuste fino da área de conteúdo do sidebar (aba Resumo), organizando-a em duas colunas (45%/55%) com separador vertical e cards comerciais compactos.

## Alterações Propostas

### UI Architect & Supabase Engineer
- **Layout de Colunas**: Reestruturar a aba "Resumo" para usar um grid de duas colunas (`45%` / `55%`) com uma linha vertical divisória discreta.
- **Coluna Esquerda (Informações)**:
    - Organizar itens de contato (WhatsApp, E-mail, Instagram) e marketing (Origem, Campanha) com ícones, labels pequenos e valores.
    - Adicionar botão de ação do WhatsApp diretamente ao lado do campo.
    - Implementar seção de UTMs compacta (Source, Medium, Campaign, Content, Term) sem cards grandes.
- **Coluna Direita (Cards Comerciais)**:
    - Redesenhar cards de **Responsável**, **Reunião**, **Valor do Cliente** e **Próxima Ação**.
    - Garantir que os cards sejam compactos, com bordas claras, sombras discretas e cantos arredondados (8px).
    - Destacar valores importantes e manter ações (botões) discretas.
- **Estilo Geral**:
    - Aplicar tokens semânticos para cores de fundo (branco), textos (quase preto/cinza) e bordas.
    - Manter densidade de informação alta (compacto) para uma aparência profissional de SaaS.

## Detalhes Técnicos
- Arquivo afetado: `src/components/lead-drawer.tsx`.
- Uso de Tailwind CSS para o layout de grid e separador.
- Manutenção da lógica existente de edição inline (`EditableField`) e funções de backend.

## Verificação
- Validar o layout em diferentes resoluções de desktop.
- Verificar se o scroll independente do conteúdo central continua funcionando.
- Confirmar que as ações nos cards (editar valor, ver calendário) continuam funcionais.
