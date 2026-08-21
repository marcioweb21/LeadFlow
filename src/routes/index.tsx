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
        {`ETAPA 10 — LEMBRETES RELATIVOS AO AGENDAMENTO

Agora criar suporte para WAITs relativos ao horário do agendamento.

Essa é uma funcionalidade CRÍTICA.

Não utilizar:

"Aguardar 24 horas"

a partir da entrada na automação.

Utilizar:

"Aguardar até 24 horas antes do agendamento."

================================

NOVO TIPO DE WAIT

Adicionar:

"Até antes do agendamento"

Opções:

24 horas antes

12 horas antes

2 horas antes

1 hora antes

30 minutos antes

15 minutos antes

10 minutos antes

5 minutos antes

================================

CONFIGURAÇÃO

Exemplo:

wait_type:

before_appointment

offset:

24

unit:

hours

anchor:

appointment.start_at

================================

CÁLCULO

Se:

appointment_start_at = 25/08/2026 15:00

e:

offset = 24 horas

resume_at deverá ser:

24/08/2026 15:00

================================

EXEMPLO

Automação:

Lembrete 24h

Trigger:

appointment_created

↓

WAIT

24h antes

↓

WHATSAPP

================================

SE AGENDAMENTO FOR CRIADO COM MENOS DE 24H

Exemplo:

Reunião:

amanhã às 10:00

Lead agenda:

hoje às 18:00

O wait de 24h já passou.

O sistema deverá possuir configuração:

"Se o horário já passou"

Opções:

Executar imediatamente

Pular etapa

Encerrar automação

================================

SE REUNIÃO FOR REAGENDADA

Exemplo:

Reunião original:

terça 15:00

Reagendada para:

quarta 16:00

Os lembretes devem ser recalculados com base no novo:

appointment.start_at.

Não continuar utilizando o horário antigo.

================================

SE CANCELADA

Se:

appointment.status = canceled

cancelar waits futuros relacionados àquele appointment.

================================

HORÁRIO

Respeitar:

timezone do appointment.

================================

FLUXO RECOMENDADO

Confirmação:

imediata

↓

24h antes

↓

1h antes

↓

opcionalmente 10min antes

↓

reunião

Essa estrutura segue uma lógica de lembretes escalonados, com confirmação imediata e lembretes próximos do horário, sem transformar a experiência em spam. :contentReference[oaicite:2]{index=2}

================================

IMPORTANTE

O sistema não deve criar quatro automações obrigatoriamente.

O usuário pode construir um único fluxo:

WAIT 24H

↓

WHATSAPP

↓

WAIT 1H

↓

WHATSAPP

↓

WAIT 10MIN

↓

WHATSAPP

Mas também poderá criar automações independentes se quiser.

================================

NÃO DUPLICAR

Se existirem:

Automação A:

Lembrete 24h

Automação B:

Lembrete geral

O sistema não deve assumir que são duplicadas.

Cada automação é independente.

O administrador é responsável pela configuração.`}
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
