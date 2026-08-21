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
        {`ETAPA 8 — RETRIES, ERROS E IDEMPOTÊNCIA

Agora implemente o sistema de segurança das execuções.

Esse bloco é CRÍTICO porque o WhatsApp é uma ação externa.

Uma falha de rede pode acontecer depois que a mensagem foi enviada, mas antes que o CRM receba a confirmação.

Se simplesmente fizermos retry:

a mesma mensagem poderá ser enviada duas vezes.

Portanto, toda ação externa precisa possuir uma estratégia de idempotência. :contentReference[oaicite:3]{index=3}

================================

IDEMPOTENCY KEY

Para cada execução de ação:

gerar uma chave determinística.

Exemplo:

automation_execution_id + step_id

Essa chave deverá identificar aquela ação lógica.

Não gerar uma nova chave a cada retry.

================================

EXEMPLO

execution:

abc123

step:

step456

key:

abc123-step456

Retry 1:

abc123-step456

Retry 2:

abc123-step456

Sempre a mesma chave.

================================

BANCO

Preparar proteção contra duplicidade.

Exemplo:

UNIQUE:

automation_execution_id + step_id

ou equivalente.

================================

ERROS

Classificar erros:

TEMPORÁRIO

Exemplos:

- timeout;

- conexão;

- rate limit;

- indisponibilidade temporária da API.

PERMANENTE

Exemplos:

- número inválido;

- arquivo inexistente;

- configuração inválida;

- template inválido.

================================

RETRY

Erro temporário:

retry.

Erro permanente:

failed.

================================

BACKOFF

Preparar retry progressivo.

Exemplo:

1º retry:

30 segundos

2º:

2 minutos

3º:

10 minutos

Depois:

falha definitiva.

Os valores podem ficar configuráveis futuramente.

================================

HISTÓRICO

Registrar:

attempts

last_attempt_at

next_retry_at

last_error

error_code

================================

STATUS

Execution:

failed

não significa necessariamente:

Enrollment:

failed

Uma etapa pode falhar e permitir:

- retry;

- intervenção manual;

- encerramento.

================================

ERRO VISÍVEL

No CRM, o usuário deverá posteriormente conseguir ver:

"Mensagem falhou"

Erro:

"WhatsApp indisponível"

Tentativas:

2/3

Próxima tentativa:

18:40

================================

IMPORTANTE

Não esconder erros.

Não fazer retry infinito.

Não duplicar mensagens.

A lógica de retry deve ser segura para APIs externas. Sistemas de execução durável normalmente assumem que workers podem receber uma tarefa mais de uma vez e recomendam idempotência nos efeitos externos. :contentReference[oaicite:4]{index=4}`}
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
