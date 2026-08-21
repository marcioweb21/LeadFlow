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
        'Faça o refinamento final do Sidebar existente.\n\nNesta etapa ajuste somente atividades, footer, scroll e acabamento visual.\n\nATIVIDADES RECENTES\n\nNa área inferior direita do conteúdo, mostrar:\n\nATIVIDADES RECENTES\n\nUtilizar uma timeline vertical.\n\nCada atividade deve possuir:\n\npequeno círculo;\n\nlinha vertical;\n\ntítulo;\n\ndescrição;\n\ndata/hora.\n\nExemplo:\n\nLead movido para Agendado\n\npor Pedro Santos\n\n18/08/2026 às 10:45\n\nReunião agendada\n\npara 26/08/2026 às 14:00\n\npor Pedro Santos\n\nValor do cliente definido\n\nR$ 5.000,00\n\npor Pedro Santos\n\nLead criado\n\npor Sistema\n\n18/08/2026 às 10:23\n\nNo final:\n\nVer todas atividades\n\ncomo botão horizontal.\n\nUtilizar os dados reais do sistema.\n\nFOOTER\n\nO footer deve ficar fixo na parte inferior absoluta do sidebar.\n\nMesmo quando o usuário rolar o conteúdo, ele continua visível.\n\nMostrar:\n\nEnviar WhatsApp\n\nLigar\n\nCriar tarefa\n\nAgendar reunião\n\nDesqualificar\n\nOs quatro primeiros devem ser botões brancos com borda cinza clara.\n\nDesqualificar deve ser vermelho.\n\nTodos possuem ícones pequenos.\n\nDesqualificar possui uma seta/dropdown.\n\nSCROLL\n\nGarantir exatamente:\n\nPipeline → scroll independente\n\nSidebar → scroll independente\n\nDentro do sidebar:\n\nHeader → FIXO\n\nConteúdo → SCROLL\n\nFooter → FIXO\n\nNão permitir:\n\nscroll duplo desnecessário;\n\nscroll horizontal;\n\nfooter se movimentando;\n\nheader se movimentando;\n\nPipeline rolando junto com sidebar.\n\nACABAMENTO\n\nO resultado deve ser:\n\ncompacto;\n\nmoderno;\n\nlimpo;\n\nprofissional;\n\nsemelhante a um CRM SaaS;\n\ncom bastante informação sem parecer poluído.\n\nEvitar:\n\npadding excessivo;\n\nfontes grandes;\n\ncards gigantes;\n\nsombras fortes;\n\nbotões enormes;\n\nexcesso de cores.\n\nNão alterar funcionalidades ou arquitetura.\n\nApenas finalize o refinamento visual.' (on element 'body' at '/src/routes/index.tsx:1')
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
