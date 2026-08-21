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
        {`ETAPA 7 — REGRAS DE SAÍDA DAS AUTOMAÇÕES

Agora implemente as regras que permitem interromper uma automação quando o lead atingir um determinado objetivo.

Isso é ESSENCIAL para follow-ups.

Exemplo:

Lead entrou no follow-up.

↓

Mensagem 1

↓

Aguardar 1 dia

↓

Mensagem 2

↓

Lead responde

↓

AUTOMAÇÃO DEVE PARAR

Não continuar mandando follow-ups.

================================

OBJETIVO

Adicionar à automação uma configuração:

"Quando o lead atingir o objetivo, remover da automação."

Opções:

○ Nunca remover automaticamente

○ Quando responder

○ Quando agendar reunião

○ Quando confirmar reunião

○ Quando entrar em determinada etapa

○ Quando receber determinada tag

○ Quando condição personalizada for verdadeira

================================

GOAL

Preparar também o conceito:

automation_goal

Exemplo:

goal_type = lead_replied

================================

INTERFACE

Na automação, adicionar seção:

"Regra de saída"

Descrição:

"Defina quando o lead deve deixar esta automação."

Exemplo:

☑ Remover quando o lead responder

================================

FOLLOW-UP

Para uma automação de follow-up:

Gatilho:

Lead entrou em Follow-up 1

Saída:

Lead respondeu

Essa combinação deverá ser considerada recomendada.

================================

CONFLITO

Se um lead estiver em uma automação e o evento de saída ocorrer:

o futuro motor deverá marcar o enrollment como:

completed

ou:

exited

Não apagar histórico.

Não apagar mensagens.

Não apagar execução.

================================

IMPORTANTE

Nesta etapa apenas configurar e persistir a regra.

Não implementar ainda o executor que realmente interromperá a automação.

O motor será responsável por isso posteriormente.

================================

SEGURANÇA

Quando uma regra de saída for configurada:

ela deverá estar vinculada à automação correta.

Nunca aplicar uma regra de saída de outra automação.

================================

VISUAL

No topo do construtor mostrar:

Entrada:

"Lead entrou em Follow-up 1"

Saída:

"Lead respondeu"

Isso dará ao usuário uma visão clara de:

QUANDO COMEÇA

e:

QUANDO TERMINA.' (on element 'body' at '/src/routes/index.tsx:1')`}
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
