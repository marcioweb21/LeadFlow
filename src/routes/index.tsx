import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, KanbanSquare, ListChecks, Shield, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sistema operacional comercial para agências" },
      {
        name: "description",
        content:
          "Quiz de qualificação, CRM, pipeline inteligente e tarefas do SDR em um só fluxo. Saiba qual lead atender agora e o que fazer com ele.",
      },
      { property: "og:title", content: "Sistema operacional comercial para agências" },
      { property: "og:description", content: "Quiz, CRM, pipeline inteligente e tarefas do SDR em um fluxo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classificação automática e lead criado direto no funil." },
  { icon: KanbanSquare, title: "Pipeline inteligente", text: "11 etapas padrão e a próxima ação definida a cada movimento de card." },
  { icon: ListChecks, title: "Fila do SDR", text: "Atrasado, agora, hoje: o time sempre sabe quem atender primeiro." },
  { icon: BarChart3, title: "Dashboard de verdade", text: "Taxa de agendamento, comparecimento, fechamento, ticket médio e receita." },
  { icon: Zap, title: "Automação sem esforço", text: "Tarefas criadas e recalculadas sozinhas conforme o lead avança." },
  { icon: Shield, title: "Multi-tenant seguro", text: "Cada agência com dados isolados por políticas de acesso no banco." },
];

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="hidden">
        {`IMPLEMENTAÇÃO DA AGENDA COMERCIAL — PARTE 6

Integração final, segurança e validação

Esta é a etapa final da implementação da Agenda Comercial.

Não adicionar novas funcionalidades desnecessárias. Revisar e integrar tudo que foi implementado nas etapas anteriores.

1. REGRA DE OURO

A Agenda deve funcionar como uma:

CENTRAL DE COMANDO DO SDR

O SDR não deve precisar:

ir no funil
→ procurar lead
→ abrir lead
→ procurar reunião
→ descobrir horário
→ voltar
→ procurar outro lead

O fluxo deve ser:

Agenda → reunião → lead → ação.

Tudo deve estar conectado.

2. FLUXO PRINCIPAL

Validar:

Dashboard
↓
Agenda de hoje
↓
Ver agenda
↓
Agenda semanal
↓
Selecionar reunião
↓
Drawer da reunião
↓
Confirmar / entrar em contato / reagendar / abrir lead
↓
Drawer completo do lead
↓
Operar lead
↓
Voltar para Agenda mantendo o contexto

3. ISOLAMENTO DE WORKSPACE

Garantir que:

usuários só visualizem dados do próprio workspace

reuniões sejam isoladas por workspace

leads sejam isolados por workspace

tarefas sejam isoladas por workspace

calendários sejam isolados por workspace

responsáveis sejam isolados por workspace

Nunca permitir vazamento de dados entre workspaces.

4. NÃO QUEBRAR FUNCIONALIDADES

Não modificar o funcionamento atual de:

CRM

Leads

Funis

Formulários

Quiz

Respostas

Pixel

Conversion API

Automações

WhatsApp

Workspaces

Usuários

Permissões

A Agenda deve ser integrada à arquitetura existente.

5. DADOS

Não criar:

leads fictícios

reuniões fictícias

tarefas fictícias

calendários paralelos

registros duplicados

Utilizar somente os dados reais existentes.

6. SINCRONIZAÇÃO

Toda alteração de reunião deve refletir imediatamente nos componentes relacionados.

Testar:

Agendamento

Criar reunião → aparece na Agenda.

Reagendamento

Alterar horário → horário antigo libera imediatamente e novo horário fica ocupado.

Responsável

Alterar responsável → atualizar reunião, lead, tarefas e calendário conforme configuração.

Confirmação

Confirmar reunião → atualizar status e timeline.

No-show

Marcar no-show → atualizar reunião, lead, timeline e próxima ação.

Realizada

Marcar realizada → registrar resultado e atualizar indicadores.

Cancelamento

Cancelar → retirar da disponibilidade e atualizar dados relacionados.

7. PERFORMANCE

A Agenda deve priorizar:

carregamento rápido

poucos cliques

atualização em tempo real

interface limpa

operação simples

Não criar uma interface excessivamente complexa.

8. TESTE FINAL

Antes de finalizar, testar:

Abrir Agenda.

Visualizar semana.

Filtrar por responsável.

Filtrar por status.

Abrir reunião.

Abrir lead.

Voltar para reunião.

Reagendar.

Confirmar reunião.

Marcar no-show.

Reagendar no-show.

Marcar reunião como realizada.

Alterar responsável.

Arrastar reunião para outro horário.

Verificar liberação do horário anterior.

Verificar atualização das tarefas.

Verificar atualização do Dashboard.

Verificar timeline.

Verificar isolamento entre workspaces.

Confirmar que nenhuma funcionalidade existente foi quebrada.

O resultado final deve ser uma Agenda Comercial integrada ao Veazzy, funcionando como agenda + central de tarefas + acompanhamento de reuniões + acesso rápido ao lead.`}
      </div>
      
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-6">
        <img src="/leadflow-logo.png" alt="LeadFlow" className="h-8 w-auto object-contain" />
        <div className="ml-auto flex gap-2">
          <Link to="/auth">
            <Button variant="ghost" size="sm">Entrar</Button>
          </Link>
          <Link to="/auth">
            <Button size="sm">Começar grátis</Button>
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
          Para agências de marketing e vendas
        </p>
        <h1 className="mt-6 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
          Qual lead atender agora — e exatamente o que fazer com ele
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground">
          Do quiz de captação ao contrato fechado: captação, qualificação, CRM, pipeline inteligente e a fila de tarefas
          do SDR em um único fluxo conectado.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/auth">
            <Button size="lg">
              Criar minha operação <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card-soft p-6">
              <f.icon className="h-5 w-5 text-primary" />
              <h2 className="mt-3 text-sm font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        Operação Comercial · Fase 1 e 2 disponíveis: núcleo comercial e quizzes.
      </footer>
    </div>
  );
}
