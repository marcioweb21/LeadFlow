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
        {`ETAPA 9 — DASHBOARD GERAL DE AUTOMAÇÕES

Agora vamos criar o DASHBOARD da aba Automações.

O objetivo é que o usuário consiga entender rapidamente a saúde das automações sem precisar abrir cada fluxo individualmente.

IMPORTANTE:

Utilizar dados reais do banco.

NÃO criar números fictícios.

NÃO criar métricas estáticas.

NÃO duplicar informações já existentes em outros dashboards do CRM sem necessidade.

================================

ESTRUTURA

Na parte superior da aba Automações mostrar:

AUTOMAÇÕES

[ + Nova automação ]

Abaixo:

Cards de indicadores.

================================

CARD 1

AUTOMAÇÕES ATIVAS

Mostrar:

quantidade de automações com status active.

================================

CARD 2

LEADS EM AUTOMAÇÃO

Mostrar:

quantidade de enrollments ativos.

Considerar:

pending

running

waiting

Não considerar:

completed

exited

canceled

================================

CARD 3

EXECUÇÕES HOJE

Mostrar:

quantidade de executions iniciadas no dia atual.

================================

CARD 4

FALHAS

Mostrar:

quantidade de executions failed no período selecionado.

================================

CARD 5

AGUARDANDO

Mostrar:

quantidade de executions atualmente waiting.

================================

PERÍODO

Adicionar seletor:

Hoje

7 dias

30 dias

90 dias

O período deve afetar as métricas temporais.

================================

GRÁFICO 1

"Atividade das automações"

Mostrar evolução das execuções ao longo do tempo.

Separar:

- concluídas;

- falhas;

- em execução.

================================

GRÁFICO 2

"Saúde das automações"

Mostrar:

Sucesso

Falha

Em andamento

Aguardando

================================

TOP AUTOMAÇÕES

Mostrar lista:

Automação

Leads

Execuções

Sucesso

Falhas

Exemplo:

Follow-up 1

142 leads

318 execuções

97% sucesso

3% falhas

Os números acima são apenas exemplo visual.

NÃO inserir esses valores no sistema.

================================

ALERTAS

Se houver automações com falhas recentes:

mostrar seção:

"ATENÇÃO"

Exemplo:

⚠ Follow-up 2 possui 8 execuções com falha.

Botão:

"Ver falhas"

================================

IMPORTANTE

O dashboard deve ser rápido.

Evitar carregar todos os logs individualmente para calcular cada card no frontend.

Utilizar queries agregadas ou estrutura de métricas adequada.

Não fazer N+1 queries.

================================

ATUALIZAÇÃO

Preparar atualização dos dados sem precisar recarregar toda a página.

Se realtime já existir no CRM:

utilizar a infraestrutura existente.

Caso contrário:

utilizar refresh controlado.

Não criar polling agressivo.`}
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
