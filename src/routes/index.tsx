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
        {'Agora implemente os gatilhos relacionados a LEADS e PIPELINES.\n\nOs seguintes gatilhos devem estar disponíveis:\n\n1. Lead criado\n\nTrigger:\n\nlead_created\n\nDescrição:\n\n\"Inicia quando um novo lead é criado.\"\n\n2. Lead atualizado\n\nTrigger:\n\nlead_updated\n\nDescrição:\n\n\"Inicia quando informações do lead são atualizadas.\"\n\nIMPORTANTE:\n\nEvitar disparar esse gatilho para qualquer alteração irrelevante.\n\nPreparar a estrutura para futuramente permitir especificar quais campos alterados devem disparar a automação.\n\n3. Lead entrou em etapa\n\nTrigger:\n\npipeline_stage_entered\n\nDescrição:\n\n\"Inicia quando o lead entra em uma etapa específica.\"\n\nConfiguração:\n\npipeline_id\n\nstage_id\n\nExemplo:\n\nPipeline:\n\"Comercial\"\n\nEtapa:\n\"Follow-up 1\"\n\nResultado esperado:\n\nQuando o lead entrar nessa etapa, ele poderá ser inscrito na automação.\n\n4. Lead mudou de etapa\n\nTrigger:\n\npipeline_stage_changed\n\nDescrição:\n\n\"Inicia quando o lead muda de uma etapa para outra.\"\n\nPreparar configuração para:\n\npipeline;\n\netapa de origem;\n\netapa de destino.\n\nPermitir futuramente:\n\nQualquer etapa → determinada etapa\n\nou:\n\nEtapa A → Etapa B\n\n5. Tag adicionada\n\nTrigger:\n\ntag_added\n\nConfiguração:\n\ntag_id\n\nExemplo:\n\nTag:\n\"Lead Qualificado\"\n\n6. Tag removida\n\nTrigger:\n\ntag_removed\n\nConfiguração:\n\ntag_id\n\nIMPORTANTE:\n\nOs selects devem carregar dados reais do CRM.\n\nNão utilizar listas hardcoded.\n\nAo selecionar pipeline:\n\ncarregar somente as etapas daquele pipeline.\n\nAo selecionar tag:\n\ncarregar tags pertencentes à organização/workspace.\n\nTodas as consultas devem respeitar o isolamento por organização.\n\nNÃO iniciar automações ainda.\n\nNÃO enviar mensagens.\n\nApenas registrar corretamente a configuração do gatilho.\n\nAo finalizar, testar todos os gatilhos e suas configurações.' + " (on element 'body' at '/src/routes/index.tsx:1')"} (on element "body" at "src/routes/index.tsx:1")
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
