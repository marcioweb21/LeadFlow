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
        {`ETAPA 7 — SISTEMA DE ESPERA

Agora implemente completamente o sistema de ESPERA das automações.

O node "Aguardar" já existe visualmente no construtor.

Agora precisamos transformar sua configuração em uma estrutura consistente que posteriormente poderá ser executada pelo motor de automação.

IMPORTANTE:

Nesta etapa NÃO criar o worker definitivo.

NÃO executar delays reais ainda.

O objetivo é configurar corretamente como uma espera deverá funcionar.

================================

TIPOS DE ESPERA

================================

O node "Aguardar" deverá suportar:

1. Duração fixa

2. Até horário específico

3. Até data específica

4. Até evento

5. Janela de horário

Nesta primeira implementação, todos deverão possuir estrutura própria.

================================

DURAÇÃO FIXA

================================

Exemplos:

Aguardar 5 minutos

Aguardar 2 horas

Aguardar 1 dia

Aguardar 3 dias

Configuração:

amount

unit

Exemplo:

{

  "type": "duration",

  "amount": 1,

  "unit": "day"

}

Unidades:

- segundos

- minutos

- horas

- dias

================================

COMPORTAMENTO

Quando o motor for implementado posteriormente:

Lead chega ao node.

O sistema deverá registrar:

wait_started_at

e calcular:

resume_at

O lead NÃO deve ser considerado perdido.

Ele deverá permanecer associado à execução da automação.

================================

IMPORTANTE

Não utilizar setTimeout no frontend.

Não utilizar timer do navegador.

Não depender da aba do CRM permanecer aberta.

A espera deverá ser representada como DADO PERSISTENTE para que o futuro executor consiga retomá-la.

================================

INTERFACE

Mostrar:

"Aguardar"

Quantidade

Unidade

Preview:

"Aguardar 2 dias antes de continuar."

================================

VALIDAÇÃO

Não permitir:

- valor zero;

- valor negativo;

- unidade inválida.

Permitir valores inteiros.

Se futuramente houver necessidade de segundos, suportar.

================================

REGRA IMPORTANTE

Uma espera NÃO significa enviar mensagem.

Ela apenas pausa o caminho da execução.

Salvar a configuração no automation_step.

Não executar nada agora.' (on element 'body' at '/src/routes/index.tsx:1')`}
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
