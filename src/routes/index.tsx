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
        {`ETAPA 9 — LISTA DE AUTOMAÇÕES

Agora melhorar a visualização da lista principal de automações.

A lista deverá permitir administrar e monitorar todas as automações.

================================

COLUNAS

Mostrar:

Nome

Tipo

Gatilho

Status

Leads ativos

Última execução

Taxa de sucesso

Falhas

Atualizada em

Ações

================================

STATUS

Utilizar:

ATIVA

PAUSADA

RASCUNHO

ARQUIVADA

================================

INDICADORES

Ativa:

● Ativa

Pausada:

● Pausada

Rascunho:

● Rascunho

Arquivada:

● Arquivada

Utilizar os padrões visuais existentes do CRM.

================================

TIPO

Mostrar categorias:

Follow-up

Confirmação

Lembrete

Agendamento

Comercial

Personalizada

================================

EXEMPLO

Follow-up 1

Tipo:

Follow-up

Gatilho:

Lead entrou em Follow-up 1

Status:

Ativa

Leads ativos:

32

Última execução:

Hoje, 16:42

Sucesso:

98%

Falhas:

2

================================

FILTROS

Adicionar:

Todos

Ativas

Pausadas

Rascunhos

Arquivadas

================================

BUSCA

Campo:

"Buscar automação..."

Pesquisar por:

- nome;

- tipo;

- gatilho.

================================

ORDENAÇÃO

Permitir ordenar por:

- nome;

- última execução;

- quantidade de leads;

- falhas;

- data de criação.

================================

AÇÕES

Cada automação poderá possuir:

Abrir

Duplicar

Pausar

Ativar

Arquivar

Excluir

Ver execuções

================================

PAUSAR

Ao pausar:

não iniciar novos enrollments.

Leads que já estão em execução deverão seguir a política configurada pela automação.

Não cancelar silenciosamente execuções existentes.

================================

ARQUIVAR

Arquivar não deve apagar histórico.

A automação deixa de aparecer na lista padrão.

Pode ser recuperada através do filtro:

"Arquivadas".

================================

IMPORTANTE

Não apagar executions quando:

- automação for pausada;

- automação for arquivada;

- automação for renomeada.

O histórico precisa permanecer preservado.

Isso permite investigar posteriormente o que aconteceu em cada execução. Sistemas de automação maduros mantêm histórico de runs separado da definição atual do workflow. :contentReference[oaicite:1]{index=1}`}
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
