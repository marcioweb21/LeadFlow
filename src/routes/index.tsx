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
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classification automática e lead criado direto no funil." },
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
        {`ETAPA 10 — MODELO DE DADOS DO AGENDAMENTO

Agora vamos preparar a estrutura das automações para trabalhar corretamente com AGENDAMENTOS.

IMPORTANTE:

O agendamento será a fonte de verdade para todas as automações relacionadas à reunião.

NÃO calcular lembretes com base no horário em que o lead entrou na automação.

Sempre utilizar o horário real do agendamento.

================================

DADOS NECESSÁRIOS

A execução de uma automação de agendamento deverá conseguir acessar:

appointment_id

lead_id

responsible_id

start_at

end_at

timezone

status

meeting_type

meeting_link

location

created_at

updated_at

================================

STATUS

Preparar suporte para:

scheduled

confirmed

rescheduled

canceled

completed

no_show

pending

================================

IMPORTANTE

O status do agendamento deve permanecer sincronizado com o sistema de agendamento já existente.

Não criar um segundo calendário.

Não criar uma segunda fonte de verdade.

================================

VARIÁVEIS

Adicionar variáveis disponíveis para mensagens:

{{nome}}

{{data_reuniao}}

{{hora_reuniao}}

{{data_hora_reuniao}}

{{link_reuniao}}

{{responsavel}}

{{tipo_reuniao}}

{{timezone}}

================================

EXEMPLO

Mensagem:

Olá {{nome}}!

Sua reunião está marcada para {{data_reuniao}} às {{hora_reuniao}}.

Link:

{{link_reuniao}}

================================

TIMEZONE

Sempre utilizar o timezone do agendamento.

Caso o agendamento possua timezone próprio:

usar o timezone do agendamento.

Caso não possua:

usar timezone da organização.

Nunca assumir UTC ou outro timezone fixo.

================================

REAGENDAMENTO

Quando um agendamento for alterado:

o sistema deverá reconhecer que:

start_at mudou.

As automações relacionadas ao horário precisam ser recalculadas.

================================

CANCELAMENTO

Quando status = canceled:

as automações de lembrete daquele agendamento deverão ser interrompidas.

Não apagar histórico.

================================

MÚLTIPLOS AGENDAMENTOS

Um mesmo lead pode possuir vários agendamentos.

Cada automação deverá identificar o:

appointment_id

ao qual está vinculada.

Não misturar o horário de uma reunião com outro agendamento do mesmo lead.

================================

IMPORTANTE

O appointment_id deverá acompanhar o enrollment da automação.

Exemplo:

enrollment

lead_id = 123

appointment_id = 456

Assim o motor sabe exatamente qual reunião está sendo acompanhada.`}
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
