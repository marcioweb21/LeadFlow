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
        {`ETAPA 8 — ENTRADA DE LEADS NAS AUTOMAÇÕES

Agora implemente o mecanismo que coloca um lead dentro de uma automação quando o gatilho configurado acontecer.

A estrutura deverá ser:

EVENTO

↓

TRIGGER MATCH

↓

VALIDAR AUTOMAÇÃO

↓

VALIDAR LEAD

↓

VERIFICAR DUPLICIDADE

↓

CRIAR ENROLLMENT

↓

INICIAR EXECUTION

================================

EXEMPLO

Automação:

Follow-up 1

Gatilho:

Lead entrou em "Follow-up 1"

Evento:

Lead mudou para Follow-up 1

Sistema verifica:

Existe automação ativa com esse gatilho?

SIM

↓

Pode esse lead entrar?

↓

Não existe enrollment ativo?

↓

CRIAR ENROLLMENT

================================

VALIDAÇÕES

Antes de criar enrollment verificar:

1. Automação está ativa?

2. Lead pertence à mesma organização?

3. Gatilho corresponde ao evento?

4. Lead está permitido pelas regras de entrada?

5. Lead já está nesta automação?

6. Existe regra de reentrada?

7. Existe alguma regra de saída que impeça nova entrada?

================================

DUPLICIDADE

Não criar:

Enrollment 1

Enrollment 2

Enrollment 3

para o mesmo evento.

Utilizar identificador único do evento quando disponível.

Exemplo:

event_id

Além disso, preparar constraint/idempotência no banco.

================================

ENTRADA MANUAL

Quando o usuário selecionar:

"Adicionar à automação"

o sistema deverá criar enrollment manual.

Registrar:

entry_type = manual

e referência ao usuário que realizou a ação.

================================

EVENTOS AUTOMÁTICOS

Suportar futuramente:

lead_created

pipeline_stage_entered

pipeline_stage_changed

lead_replied

appointment_created

appointment_confirmed

tag_added

etc.

O motor deverá procurar apenas automações da organização correspondente.

================================

IMPORTANTE

Criar enrollment NÃO significa necessariamente enviar mensagem imediatamente.

O enrollment será criado e então o primeiro step será processado de acordo com o fluxo.

================================

SEGURANÇA

Nunca permitir que um evento de organização A crie enrollment em automação da organização B.

Todas as operações devem respeitar organization/workspace.`}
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
