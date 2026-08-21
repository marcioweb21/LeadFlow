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
        {'Agora vamos construir a nova interface da aba AUTOMAÇÕES do CRM.\n\nIMPORTANTE:\n\nA Etapa 1 criou a estrutura de dados das automações.\n\nAgora precisamos construir a interface visual que utilizará essa estrutura.\n\nNÃO recrie o CRM.\n\nNÃO altere o layout global existente.\n\nNÃO altere a sidebar principal existente, exceto para adicionar ou ajustar a entrada necessária para acessar \"Automações\".\n\nNÃO altere outras páginas do sistema.\n\nNÃO implemente ainda o motor de execução das automações.\n\nNÃO implemente ainda o construtor visual completo de fluxos.\n\nO objetivo desta etapa é criar a nova página principal de gerenciamento das automações.\n\nA página deverá seguir uma aparência moderna de SaaS/CRM, limpa, profissional e consistente com o design atual do sistema.\n\nESTRUTURA:\n\nA página deverá possuir:\n\nCabeçalho\n\nTítulo:\n\n\"Automações\"\n\nDescrição:\n\n\"Crie e gerencie automações de mensagens, follow-ups e lembretes.\"\n\nNo lado direito:\n\nbotão \"+ Criar automação\"\n\nÁrea de indicadores\n\nCriar uma linha com 4 cards:\n\nAutomações ativas\n\nEm execução agora\n\nMensagens enviadas hoje\n\nErros\n\nÁrea de categorias\n\nCriar navegação por categorias:\n\nTodas\n\nFollow-up\n\nAgendamento\n\nLembretes\n\nComercial\n\nÁrea de pesquisa e filtros\n\nAdicionar:\n\ncampo \"Buscar automação...\"\n\nbotão \"Filtros\"\n\nLista de automações\n\nExibir as automações existentes como cards.\n\nÁrea lateral de detalhes\n\nAo selecionar uma automação, abrir um painel lateral mostrando informações e uma prévia visual do fluxo.\n\nIMPORTANTE:\n\nA página deve utilizar dados reais do banco criado na Etapa 1.\n\nNão criar automações fictícias no banco.\n\nDurante desenvolvimento, dados mockados podem ser usados somente como fallback visual temporário, mas a interface final deve estar preparada para consumir os dados reais.\n\nA página precisa possuir estados para:\n\ncarregando;\n\nvazio;\n\nerro;\n\ndados disponíveis.\n\nNão implementar ainda o editor de automações.\n\nO botão \"Criar automação\" poderá existir visualmente, mas sua implementação completa será feita posteriormente.\n\nAo finalizar, verifique que a nova página não quebrou nenhuma página existente do CRM.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
