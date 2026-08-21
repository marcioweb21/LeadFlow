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
        {'Agora implemente a estrutura de dados necessária para representar as ETAPAS de uma automação.\n\nA entidade principal é a automação criada anteriormente.\n\nCada automação poderá possuir várias etapas.\n\nCrie uma estrutura conceitualmente chamada:\n\nautomation_steps\n\nCada etapa deverá estar vinculada a uma única automação.\n\nA estrutura deverá suportar, no mínimo:\n\nid\n\nautomation_id\n\nstep_type\n\nname\n\ndescription\n\nposition\n\nconfiguration\n\nis_active\n\ncreated_at\n\nupdated_at\n\nO campo position deverá determinar a ordem da etapa dentro da automação.\n\nA estrutura precisa permitir futuramente que uma automação seja representada como:\n\nGATILHO\n↓\nESPERA\n↓\nAÇÃO\n↓\nESPERA\n↓\nCONDIÇÃO\n↓\nRAMIFICAÇÃO\n↓\nAÇÃO\n\nPortanto, NÃO modele a automação simplesmente como uma lista rígida de mensagens.\n\nO sistema precisa suportar diferentes tipos de etapa.\n\nPrepare o step_type para tipos como:\n\ntrigger\n\ndelay\n\nwhatsapp_message\n\nwhatsapp_audio\n\nwhatsapp_image\n\nwhatsapp_video\n\nwhatsapp_file\n\ncondition\n\ntask\n\nnotification\n\nmove_pipeline_stage\n\nchange_responsible\n\nadd_tag\n\nremove_tag\n\nupdate_field\n\nend\n\nNão é necessário implementar o comportamento de todos esses tipos agora.\n\nA estrutura deve apenas estar preparada para suportá-los.\n\nPara configurações específicas de cada etapa, utilize uma estrutura flexível compatível com o banco atual, preferencialmente JSON/JSONB quando fizer sentido.\n\nExemplo conceitual:\n\nUma etapa delay poderá armazenar:\n\n{\n\"amount\": 1,\n\"unit\": \"day\"\n}\n\nUma etapa WhatsApp poderá futuramente armazenar:\n\n{\n\"message_template_id\": \"...\",\n\"phone_source\": \"lead_responsible\"\n}\n\nUma condição poderá futuramente armazenar seus critérios.\n\nIMPORTANTE:\n\nNão codifique essas configurações diretamente no frontend.\n\nA estrutura precisa permitir que o backend seja a fonte de verdade.\n\nTambém prepare os relacionamentos necessários para:\n\nautomation_flows → automation_steps\n\nGaranta que:\n\nexcluir uma automação não deixe etapas órfãs;\n\numa etapa não possa pertencer a outra organização;\n\nposition seja consistente;\n\nseja possível inserir/reordenar etapas futuramente.\n\nAinda NÃO implemente o editor visual.\n\nAinda NÃO execute as etapas.\n\nAinda NÃO envie WhatsApp.\n\nApenas prepare a estrutura de dados.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
