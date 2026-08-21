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
        {'Agora construa os cards individuais que representarão cada automação.\n\nCada automação deverá aparecer em um card visual moderno.\n\nEstrutura do card:\n\n┌────────────────────────────────────────────────────────────┐\n│ Ícone Nome da automação ● Ativa ... │\n│ │\n│ Descrição / gatilho │\n│ │\n│ [Categoria] [X etapas] [WhatsApp] [X leads ativos] │\n│ │\n│ ────────────────────────────────────────────────────────── │\n│ │\n│ X enviadas X respostas │\n│ │\n│ [Ver execução] [Editar] │\n└────────────────────────────────────────────────────────────┘\n\nINFORMAÇÕES:\n\nNome:\nautomation_flows.name\n\nDescrição:\nautomation_flows.description\n\nCategoria:\nautomation_flows.category\n\nStatus:\nautomation_flows.status\n\nQuantidade de etapas:\ncontagem de automation_steps relacionada à automação.\n\nLeads ativos:\ncontagem de automation_enrollments ativos.\n\nAs métricas de mensagens e respostas devem utilizar dados reais when disponíveis.\n\nCaso o motor de execução ainda não tenha dados, mostrar 0 ou estado apropriado.\n\nSTATUS:\n\nAtiva:\n● Ativa\n\nPausada:\n● Pausada\n\nRascunho:\n● Rascunho\n\nArquivada:\n● Arquivada\n\nCada status deve possuir tratamento visual diferente, porém discreto.\n\nCATEGORIAS:\n\nFollow-up\nAgendamento\nLembretes\nComercial\n\nCada categoria pode possuir ícone próprio e identificação visual.\n\nAdicionar menu de três pontos:\n\n[...]\n\nPreparar opções:\n\nEditar\n\nDuplicar\n\nPausar/Ativar\n\nArquivar\n\nNesta etapa, somente implementar as ações que já forem seguras e suportadas pela arquitetura atual.\n\nNão implementar ainda o construtor completo.\n\nO card deve permitir selecionar a automação.\n\nAo selecionar:\n\ndestacar o card;\n\nabrir o painel lateral de detalhes.\n\nO layout deve funcionar bem com muitas automações.\n\nNão utilizar uma tabela tradicional como layout principal.\n\nA interface deve priorizar cards, leitura rápida e hierarquia visual.\n\nNão criar dados fictícios permanentes.\n\nAo finalizar, teste com:\n\nnenhuma automação;\n\numa automação;\n\nvárias automações;\n\nnomes longos;\n\ndescrições longas;\n\ncategorias diferentes;\n\ndiferentes status.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
