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
        {`ETAPA 7 — VALIDAÇÃO COMPLETA

Agora faça a validação completa do sistema de:

- espera;

- condições;

- AND/OR;

- ramificações;

- regras de saída;

- horários.

================================

TESTE 1 — DELAY

Criar:

Gatilho

↓

Aguardar 5 minutos

↓

WhatsApp

Salvar.

Recarregar.

Validar configuração.

================================

TESTE 2 — DELAY LONGO

Criar:

Aguardar 3 dias.

Validar:

amount = 3

unit = day

================================

TESTE 3 — HORÁRIO

Configurar:

Aguardar até 08:00.

Validar:

horário.

Timezone.

================================

TESTE 4 — CONDIÇÃO SIMPLES

Criar:

Lead respondeu?

SIM → Encerrar

NÃO → WhatsApp

Validar conexões.

================================

TESTE 5 — AND

Criar:

Score > 70

AND

Orçamento >= 1500

SIM → Agendamento

NÃO → Follow-up

================================

TESTE 6 — OR

Criar:

Lead pediu reunião

OR

Score > 90

SIM → Agendamento

NÃO → Follow-up

================================

TESTE 7 — FOLLOW-UP

Criar:

Lead entrou em Follow-up 1

↓

WhatsApp

↓

Aguardar 1 dia

↓

Condição:

Lead respondeu?

SIM → Encerrar

NÃO → WhatsApp

↓

Aguardar 2 dias

↓

WhatsApp

↓

Encerrar

Esse deve ser considerado um dos principais testes da etapa.

================================

TESTE 8 — SAÍDA

Configurar:

"Remover quando lead responder."

Validar persistência.

================================

TESTE 9 — FLUXO INCOMPLETO

Criar condição sem saída NÃO.

Salvar como rascunho.

Resultado:

permitido.

Tentar ativar.

Mostrar aviso de fluxo incompleto.

================================

TESTE 10 — REGRESSÃO

Verificar:

- Leads

- Pipeline

- WhatsApp

- Conversas

- Agendamentos

- Tarefas

- Automações

Nada existente pode quebrar.

================================

REGRA CRÍTICA

Ainda NÃO implementar:

- execução real dos delays;

- worker;

- cron;

- fila;

- envio automático;

- avaliação real das condições;

- entrada automática de leads;

- saída automática dos leads.

Esta etapa apenas cria a estrutura lógica.

O resultado deverá ser:

TRIGGER

↓

WAIT

↓

ACTION

↓

WAIT

↓

CONDITION

↙        ↘

YES       NO

↓          ↓

ACTION     WAIT

↓          ↓

END        ACTION

E a automação deverá possuir:

ENTRADA

+

FLUXO

+

CONDIÇÕES

+

SAÍDA

Tudo persistido corretamente.

A arquitetura agora estará pronta para a próxima etapa:

ETAPA 8 — MOTOR DE EXECUÇÃO DAS AUTOMAÇÕES.' (on element 'body' at '/src/routes/index.tsx:1')`}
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
