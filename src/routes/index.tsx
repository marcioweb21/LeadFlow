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
        {'Agora refine a experiência da página AUTOMAÇÕES.\n\nIMPLEMENTE OS ESTADOS:\n\nLoading\n\nEnquanto os dados estão sendo carregados:\n\nmostrar skeletons nos cards.\n\nNão mostrar uma tela branca.\n\nEmpty state\n\nQuando não houver automações:\n\nMostrar:\n\n\"Você ainda não possui automações\"\n\nDescrição:\n\n\"Crie sua primeira automação para começar a automatizar seus follow-ups, confirmações e lembretes.\"\n\nBotão:\n\n\"+ Criar automação\"\n\nEmpty state de filtro\n\nQuando existem automações, mas nenhum resultado corresponde ao filtro:\n\n\"Não encontramos automações\"\n\nBotão:\n\n\"Limpar filtros\"\n\nError state\n\nCaso ocorra erro ao carregar:\n\n\"Não foi possível carregar as automações.\"\n\nAdicionar ação:\n\n\"Tentar novamente\"\n\nNão expor detalhes técnicos ao usuário.\n\nSuccess feedback\n\nQuando uma ação for executada com sucesso, utilizar toast discreto.\n\nExemplos:\n\n\"Automação ativada.\"\n\n\"Automação pausada.\"\n\n\"Automação arquivada.\"\n\nRESPONSIVIDADE:\n\nDesktop:\n\nsidebar principal existente;\n\nconteúdo principal;\n\ncards de indicadores em 4 colunas;\n\ncards de automação;\n\npainel lateral quando selecionado.\n\nTablet:\n\nindicadores em 2 colunas;\n\nautomações em uma coluna;\n\npainel lateral adaptado.\n\nMobile:\n\nindicadores em 1 coluna;\n\nautomações em 1 coluna;\n\npainel lateral ocupando praticamente toda a largura;\n\nfiltros adaptados;\n\nnenhuma informação importante deve ficar cortada.\n\nIMPORTANTE:\n\nA página precisa respeitar o sistema de espaçamento, tipografia, bordas, sombras, radius e componentes já utilizados pelo CRM.\n\nNão introduzir uma identidade visual completamente diferente.\n\nA imagem de referência deve servir como inspiração para a estrutura e hierarquia, mas o resultado final precisa parecer parte do CRM existente.\n\nTambém garanta:\n\nacessibilidade básica;\n\nbotões com áreas de clique adequadas;\n\nestados hover;\n\nestados disabled;\n\nfoco de teclado;\n\ntextos não cortados;\n\ntooltips quando necessário.\n\nNão altere componentes globais sem necessidade.\n\nFaça as alterações localizadas na área Automações.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
