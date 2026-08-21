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
  { icon: Sparkles, title: "Quiz que qualifica", text: "Pontuação por resposta, classificação automática e lead criado direto no funil." },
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
        {'Agora implemente a área de indicadores da página AUTOMAÇÕES.\n\nMantenha o layout criado no bloco anterior.\n\nNo topo da página deverão existir quatro cards de indicadores.\n\nCARD 1:\n\nTítulo:\n\"Automações ativas\"\n\nValor:\nQuantidade real de automações com status ativo.\n\nInformação secundária:\nQuantidade total de automações.\n\nExemplo visual:\n\nAutomações ativas\n12\nde 16 no total\n\nCARD 2:\n\nTítulo:\n\"Em execução agora\"\n\nValor:\nQuantidade real de leads atualmente inscritos em automações ativas.\n\nSubtexto:\n\"leads\"\n\nCARD 3:\n\nTítulo:\n\"Mensagens enviadas hoje\"\n\nValor:\nQuantidade real de mensagens enviadas pelas automações no dia atual.\n\nSubtexto:\n\"WhatsApp\"\n\nCARD 4:\n\nTítulo:\n\"Erros\"\n\nValor:\nQuantidade de execuções de automação que falharam dentro do período recente definido pelo sistema.\n\nAdicionar botão/link:\n\n\"Ver logs\"\n\nIMPORTANTE:\n\nNão inventar números.\n\nOs indicadores deverão ser derivados dos dados reais disponíveis.\n\nCaso alguma métrica ainda não tenha dados suficientes porque o motor de execução ainda não foi implementado, mostrar 0 ou estado apropriado em vez de criar valores falsos.\n\nOs cards devem possuir:\n\nícone;\n\ntítulo;\n\nnúmero principal;\n\ninformação secundária;\n\nhierarquia visual clara.\n\nUse cores de destaque apenas para comunicar estados:\n\nverde para ativo/sucesso;\n\nvermelho para erros;\n\ncores neutras para métricas;\n\namarelo/laranja somente quando representar atenção.\n\nNão exagerar nas cores.\n\nOs cards devem se adaptar ao tamanho da tela.\n\nDesktop:\n4 cards em uma linha.\n\nTablet:\n2 cards por linha.\n\nMobile:\n1 card por linha.\n\nNão criar gráficos nesta etapa.\n\nNão modificar o restante da página.\n\nAo finalizar, confirme que todos os indicadores são derivados de dados reais ou exibem estado vazio/zero quando ainda não houver dados.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
