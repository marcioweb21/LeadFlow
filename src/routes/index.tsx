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
        {`ETAPA 6 — PREPARAÇÃO PARA ENVIO PELA API WHATSAPP

Agora conecte conceitualmente as ações WhatsApp ao serviço de WhatsApp já existente no CRM.

IMPORTANTE:

NÃO recriar a integração.

NÃO substituir a API.

NÃO alterar o envio manual.

NÃO alterar conversas.

O objetivo é criar uma camada reutilizável para que o futuro motor de automação consiga chamar a mesma infraestrutura.

Criar uma abstração de envio equivalente a:

sendAutomationWhatsAppMessage()

Essa função deverá receber futuramente informações como:

- automation_id;

- enrollment_id;

- execution_id;

- lead_id;

- phone_number;

- whatsapp_connection_id;

- message_type;

- content;

- media;

- variables.

A função deverá:

1. Validar os dados.

2. Resolver o número.

3. Resolver variáveis.

4. Montar o payload.

5. Chamar a integração WhatsApp existente.

6. Retornar resultado estruturado.

7. Registrar sucesso ou erro.

IMPORTANTE:

Nesta etapa NÃO executar automaticamente essa função.

Ela deve ficar disponível para ser chamada posteriormente pelo motor.

================================

IDEMPOTÊNCIA

================================

Preparar suporte para:

execution_id

ou outro identificador único.

Uma mesma execução não deve enviar a mesma mensagem duas vezes caso o sistema receba uma repetição.

A estrutura deverá permitir:

idempotency_key

por exemplo:

automation_execution_id + step_id

ou identificador equivalente.

Não inventar uma solução incompatível com o sistema atual.

================================

RESULTADO

A função deverá ser capaz de retornar futuramente algo equivalente a:

success

message_id

provider_message_id

error_code

error_message

================================

LOG

Preparar integração com automation_executions.

Quando o executor futuro chamar a ação:

deverá ser possível registrar:

- horário;

- número usado;

- tipo;

- resultado;

- ID da mensagem;

- erro.

NÃO criar logs falsos agora.

================================

SEGURANÇA

Não expor tokens da API no frontend.

Toda comunicação sensível deverá permanecer no backend/ambiente seguro já utilizado pelo CRM.

Nunca colocar credenciais WhatsApp em:

- configuration da automation_step;

- código frontend;

- HTML;

- logs públicos.

Ao finalizar, confirme que a camada está pronta para ser utilizada pelo futuro executor.`}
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
