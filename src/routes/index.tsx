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
        {'Agora faça uma validação completa de tudo que foi criado na ETAPA 1 da arquitetura de AUTOMAÇÕES.\n\nNão crie novos recursos nesta etapa sem necessidade.\n\nO objetivo é verificar se a fundação criada está correta e pronta para receber as próximas etapas.\n\nValide a existência e integridade das estruturas necessárias para:\n\nautomation_flows\n\nautomation_steps\n\nautomation_enrollments\n\nautomation_executions\n\nscheduled_actions, caso necessária\n\nmessage_templates ou estrutura equivalente reutilizada\n\nVerifique:\n\nforeign keys;\n\níndices;\n\nconstraints;\n\nRLS;\n\nisolamento por organização;\n\nrelacionamento com leads;\n\nrelacionamento com usuários;\n\nrelacionamento com pipelines/etapas;\n\nrelacionamento entre automações e etapas;\n\nrelacionamento entre inscrições e execuções;\n\nstatus válidos;\n\ntimestamps;\n\npossibilidade de múltiplos leads executarem a mesma automação;\n\npossibilidade de uma automação possuir múltiplas etapas;\n\npossibilidade de uma etapa possuir configuração dinâmica;\n\npossibilidade de delays;\n\npossibilidade de condições;\n\npossibilidade de múltiplas ações WhatsApp;\n\npossibilidade de cancelamento;\n\npossibilidade de pausa;\n\npossibilidade de erro;\n\npossibilidade de retomada futura.\n\nFaça também testes de integridade.\n\nTeste conceitualmente os seguintes cenários:\n\nCENÁRIO 1\nUma automação possui 5 etapas.\n\nResultado esperado:\nAs 5 etapas pertencem à mesma automação e possuem ordem definida.\n\nCENÁRIO 2\nA mesma automação possui 100 leads.\n\nResultado esperado:\nCada lead possui seu próprio enrollment e seu próprio estado de execução.\n\nCENÁRIO 3\nDois leads estão em etapas diferentes da mesma automação.\n\nResultado esperado:\nAs execuções são independentes.\n\nCENÁRIO 4\nUma automação é pausada.\n\nResultado esperado:\nNovas execuções não devem ser iniciadas enquanto estiver pausada.\n\nCENÁRIO 5\nUm enrollment é cancelado.\n\nResultado esperado:\nAs próximas ações pendentes relacionadas a ele podem ser identificadas e posteriormente canceladas pelo motor.\n\nCENÁRIO 6\nUsuário da empresa A tenta acessar dados da empresa B.\n\nResultado esperado:\nAcesso negado pelas políticas de segurança.\n\nCENÁRIO 7\nUma automação é excluída.\n\nResultado esperado:\nNão devem existir registros órfãos.\n\nIMPORTANTE:\n\nAinda NÃO construir:\n\ndashboard;\n\ncards;\n\nconstrutor visual;\n\neditor de automação;\n\nexecutor;\n\nworker;\n\ncron;\n\nenvio automático de WhatsApp.\n\nEsses recursos serão implementados nas próximas etapas.\n\nAo final, confirme que a arquitetura está pronta para a ETAPA 2.\n\nSe encontrar algum problema, corrija somente o necessário para deixar a fundação consistente.\n\nNÃO refatore partes não relacionadas do CRM.\n\nNÃO altere funcionalidades existentes.\n\nNÃO remova dados existentes.\n\nNÃO substitua integrações existentes.\n\nA ETAPA 1 deve terminar com uma arquitetura de dados segura, extensível e preparada para suportar múltiplas automações simultâneas.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
