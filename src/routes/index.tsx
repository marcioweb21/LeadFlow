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
        {'Agora faça a validação completa da nova aba AUTOMAÇÕES criada nesta etapa.\n\nA página precisa estar conectada às estruturas reais criadas na Etapa 1.\n\nVALIDAR:\n\nCarregamento das automações\n\nOrganização/workspace correto\n\nStatus\n\nCategorias\n\nQuantidade de etapas\n\nQuantidade de leads ativos\n\nPesquisa\n\nFiltros\n\nSeleção de automação\n\nPainel lateral\n\nPrévia do fluxo\n\nEstados de loading\n\nEmpty state\n\nError state\n\nResponsividade\n\nTESTE:\n\nCENÁRIO 1\nUsuário entra na aba Automações.\n\nResultado esperado:\nA página carrega somente as automações pertencentes à organização/workspace atual.\n\nCENÁRIO 2\nUsuário pesquisa uma automação.\n\nResultado esperado:\nSomente resultados correspondentes aparecem.\n\nCENÁRIO 3\nUsuário seleciona \"Follow-up\".\n\nResultado esperado:\nSomente automações da categoria correspondente aparecem.\n\nCENÁRIO 4\nUsuário seleciona uma automação.\n\nResultado esperado:\nPainel lateral abre mostrando os detalhes daquela automação.\n\nCENÁRIO 5\nUsuário fecha o painel.\n\nResultado esperado:\nA página retorna ao estado anterior sem perder filtros ou pesquisa.\n\nCENÁRIO 6\nNão existem automações.\n\nResultado esperado:\nEmpty state apropriado.\n\nCENÁRIO 7\nA API/banco apresenta erro.\n\nResultado esperado:\nError state + opção de tentar novamente.\n\nCENÁRIO 8\nUsuário acessa pelo celular.\n\nResultado esperado:\nInterface responsiva e funcional.\n\nIMPORTANTE:\n\nVerifique também se esta alteração causou regressões no CRM.\n\nTestar:\n\nDashboard\n\nLeads\n\nPipeline\n\nConversas\n\nWhatsApp\n\nAgendamentos\n\nTarefas\n\nConfigurações\n\nNenhuma dessas funcionalidades deve ser alterada pelo novo módulo.\n\nNÃO implemente ainda:\n\nmotor de execução;\n\nenvio automático;\n\ndelays reais;\n\ncondições reais;\n\nconstrutor drag-and-drop;\n\nregras de saída.\n\nEsses recursos serão implementados nas próximas etapas.\n\nFaça somente os ajustes necessários para concluir a interface da Etapa 2.\n\nAo finalizar, deixe a aba Automações funcional como painel de gerenciamento e visualização, pronta para receber o sistema de criação e edição de automações da próxima etapa.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
