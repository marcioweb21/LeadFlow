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
        {'Agora crie a estrutura de dados necessária para controlar a EXECUÇÃO das automações.\n\nA automação não deve executar diretamente no momento em que o lead entra nela.\n\nPrecisamos separar:\n\nAUTOMAÇÃO\n↓\nLEAD INSCRITO\n↓\nEXECUÇÃO\n↓\nPRÓXIMA ETAPA\n↓\nAÇÃO\n↓\nRESULTADO\n\nCrie uma estrutura conceitualmente chamada:\n\nautomation_enrollments\n\nEla representa um lead que foi inscrito em uma automação.\n\nDeverá possuir campos equivalentes a:\n\nid\n\nautomation_id\n\nlead_id\n\nstatus\n\ncurrent_step_id\n\nstarted_at\n\ncompleted_at\n\ncanceled_at\n\nnext_execution_at\n\ncreated_at\n\nupdated_at\n\nO status deverá permitir pelo menos:\n\nactive\n\nwaiting\n\ncompleted\n\ncanceled\n\nfailed\n\npaused\n\nDepois crie uma estrutura conceitualmente chamada:\n\nautomation_executions\n\nEla deverá registrar cada execução individual de uma etapa.\n\nCampos equivalentes:\n\nid\n\nenrollment_id\n\nautomation_id\n\nlead_id\n\nstep_id\n\nstatus\n\nscheduled_at\n\nstarted_at\n\ncompleted_at\n\nfailed_at\n\nerror_message\n\nresult\n\ncreated_at\n\nupdated_at\n\nA estrutura deve permitir saber exatamente:\n\nqual lead;\n\nqual automação;\n\nqual etapa;\n\nquando deveria executar;\n\nquando executou;\n\nse executou;\n\nse falhou;\n\nqual foi o resultado.\n\nTambém crie uma estrutura apropriada para ações futuras agendadas, caso o projeto ainda não possua um sistema equivalente.\n\nConceitualmente:\n\nscheduled_actions\n\nEssa estrutura deverá permitir que o sistema saiba:\n\n\"Existe uma ação que precisa acontecer no futuro.\"\n\nPor exemplo:\n\nLead João\nAutomação Follow-up 1\nEtapa WhatsApp #2\nExecutar em 22/08/2026 14:30\nStatus: pending\n\nIMPORTANTE:\n\nNão implemente ainda o worker/cron que executará essas ações.\n\nNão envie mensagens.\n\nNão implemente o motor de automação.\n\nEstamos apenas criando a estrutura de persistência necessária para que isso seja possível na próxima etapa.\n\nTambém garanta que a estrutura suporte múltiplos leads executando a mesma automação simultaneamente.\n\nExemplo:\n\nFollow-up 1\n→ João\n→ Maria\n→ Carlos\n→ Pedro\n\nCada lead deverá possuir sua própria execução e seu próprio estado.\n\nNunca coloque o estado de execução do lead diretamente na tabela da automação.\n\nAo finalizar, valide os relacionamentos e índices necessários para consultas por:\n\nautomation_id;\n\nlead_id;\n\nstatus;\n\nnext_execution_at;\n\nscheduled_at.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
