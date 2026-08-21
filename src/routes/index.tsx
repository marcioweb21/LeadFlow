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
        {`ETAPA 8 — TESTE COMPLETO DO MOTOR DE EXECUÇÃO

Agora valide completamente o motor de execução.

IMPORTANTE:

Começar pelos testes em ambiente controlado.

Utilizar modo de teste/sandbox quando disponível.

Não enviar mensagens reais para leads sem autorização.

================================

TESTE 1 — ENTRADA

Lead entra em uma etapa configurada.

Resultado:

Enrollment criado.

================================

TESTE 2 — PRIMEIRO STEP

Primeiro step:

WhatsApp.

Resultado:

Execution criada.

Step processado.

Resultado registrado.

================================

TESTE 3 — DELAY

Depois do WhatsApp:

Aguardar 1 dia.

Resultado:

status = waiting

resume_at configurado.

Worker não fica preso.

================================

TESTE 4 — REINÍCIO

Criar execução waiting.

Reiniciar serviço.

Resultado:

execução permanece waiting.

Após chegar resume_at:

worker recupera execução.

================================

TESTE 5 — CONDIÇÃO

Lead respondeu:

SIM.

Fluxo segue pelo caminho YES.

================================

TESTE 6 — NÃO

Lead não respondeu.

Fluxo segue pelo caminho NO.

================================

TESTE 7 — SAÍDA

Lead responde.

Regra:

"Remover quando responder."

Resultado:

enrollment = exited

Nenhuma nova mensagem do follow-up deve ser enviada.

================================

TESTE 8 — DUPLICIDADE

Enviar mesmo evento duas vezes.

Resultado:

somente um enrollment.

================================

TESTE 9 — RETRY

Simular erro temporário do WhatsApp.

Resultado:

retry criado.

================================

TESTE 10 — IDEMPOTÊNCIA

Simular:

API recebeu mensagem.

CRM não recebeu resposta.

Worker executa retry.

Resultado:

não enviar mensagem duplicada.

================================

TESTE 11 — ERRO PERMANENTE

Simular número inválido.

Resultado:

não fazer retry infinito.

Execution:

failed.

Erro registrado.

================================

TESTE 12 — CONCORRÊNCIA

Executar dois workers simultaneamente para a mesma execution.

Resultado:

somente um consegue processar.

================================

TESTE 13 — AUTOMAÇÃO PAUSADA

Automação:

paused.

Evento acontece.

Resultado:

não criar nova execução automática.

================================

TESTE 14 — AUTOMAÇÃO ARQUIVADA

Automação:

archived.

Evento acontece.

Resultado:

não iniciar.

================================

TESTE 15 — REGRESSÃO

Verificar:

- Leads;

- Pipeline;

- WhatsApp;

- Conversas;

- Agendamentos;

- Tarefas;

- Dashboard;

- Automações.

Nada existente pode ser quebrado.

================================

RESULTADO FINAL

Ao terminar esta etapa, deverá existir um fluxo funcional:

EVENTO

↓

ENROLLMENT

↓

EXECUTION

↓

STEP

↓

AÇÃO

↓

CHECKPOINT

↓

PRÓXIMO STEP

↓

WAIT

↓

WORKER

↓

CONTINUAÇÃO

O sistema deve sobreviver a:

- refresh;

- navegador fechado;

- usuário offline;

- reinício do backend;

- retry;

- webhook duplicado;

- worker duplicado.

IMPORTANTE:

Não criar uma segunda arquitetura de execução se o projeto já possuir filas, jobs ou workers.

Reutilizar a infraestrutura existente sempre que possível.

A próxima etapa será:

ETAPA 9 — MONITORAMENTO, HISTÓRICO E VISUALIZAÇÃO DAS EXECUÇÕES.

Nela vamos transformar o motor em algo que você consegue acompanhar visualmente dentro do CRM:

"quantos leads estão nessa automação, em qual etapa cada um está, quais mensagens foram enviadas, quais falharam e por quê."`}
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
