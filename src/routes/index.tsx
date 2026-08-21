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
        {'Agora implemente o painel lateral de detalhes que aparece quando uma automação é selecionada.\n\nO painel deverá abrir no lado direito da tela sem navegar para outra página.\n\nO restante da página deverá permanecer visível atrás dele.\n\nESTRUTURA:\n\nCabeçalho:\n\nNome da automação\n\nStatus:\n\n● Ativa\n\nBotão:\n\nX\n\nAbaixo:\n\nTabs:\n\n[Fluxo]\n[Configurações]\n[Leads em execução]\n[Histórico]\n\nNesta etapa, algumas tabs podem ser somente visuais/preparadas caso suas funcionalidades ainda não tenham sido implementadas.\n\nTAB FLUXO:\n\nMostrar uma prévia visual simplificada da automação.\n\nExemplo:\n\nGatilho\n↓\nAguardar 5 minutos\n↓\nEnviar WhatsApp\n↓\nAguardar 1 dia\n↓\nCondição\n↓\nContinuar / Encerrar\n\nIMPORTANTE:\n\nNesta etapa o fluxo mostrado deve ser derivado das automation_steps existentes.\n\nNão implementar ainda o editor drag-and-drop.\n\nApenas representar visualmente as etapas existentes.\n\nCada etapa deve mostrar:\n\nícone;\n\nnome;\n\ntipo;\n\nconfiguração resumida.\n\nExemplos:\n\n⚡ Gatilho\nLead entrou na etapa \"Follow-up 1\"\n\n⏱ Aguardar\n5 minutos\n\n💬 WhatsApp\nMensagem de follow-up\n\n🔀 Condição\nLead respondeu?\n\nNo final do painel:\n\nBotão:\n\n\"Editar fluxo\"\n\nEsse botão ficará preparado para a implementação do construtor visual da Etapa 5.\n\nTambém adicionar:\n\n\"Duplicar\"\n\nquando suportado.\n\nO painel deverá ter rolagem própria.\n\nIMPORTANTE:\n\nA abertura do painel lateral NÃO deve causar uma segunda rolagem na página inteira de maneira incorreta.\n\nO painel deve possuir:\n\naltura total disponível;\n\noverflow vertical independente;\n\nheader fixo;\n\nconteúdo rolável;\n\nações importantes acessíveis.\n\nNo desktop, o painel deve ocupar aproximadamente 35% a 40% da largura da área principal.\n\nEm telas menores, deverá se adaptar para ocupar uma largura apropriada.\n\nNão criar um modal central.\n\nQueremos um SIDEBAR/PANEL lateral.\n\nAo fechar:\n\npreservar filtros;\n\npreservar pesquisa;\n\npreservar posição da página.\n\nAo finalizar, teste abertura e fechamento repetidamente e certifique-se de que não existem problemas de scroll ou sobreposição.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
