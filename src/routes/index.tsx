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
        {'Agora implemente os gatilhos relacionados ao WHATSAPP.\n\nO CRM já possui WhatsApp conectado via API.\n\nNÃO recrie a integração.\n\nNÃO substitua a API existente.\n\nO sistema de automações deverá apenas consumir os eventos já disponíveis na arquitetura do CRM.\n\nDisponibilizar:\n\n1. Mensagem recebida\n\ntrigger_type:\n\nwhatsapp_message_received\n\nDescrição:\n\n\"Inicia quando o lead envia uma mensagem.\"\n\n2. Lead respondeu\n\ntrigger_type:\n\nlead_replied\n\nDescrição:\n\n\"Inicia quando o lead responde a uma mensagem/conversa.\"\n\nEsse gatilho deverá ser preparado para futuramente identificar:\n\nconversa;\n\nlead;\n\nmensagem;\n\nnúmero WhatsApp;\n\nresponsável.\n\n3. Lead sem resposta\n\ntrigger_type:\n\nlead_no_response\n\nDescrição:\n\n\"Inicia quando o lead não responde durante determinado período.\"\n\nConfiguração:\n\nTempo sem resposta.\n\nExemplos:\n\n5 minutos\n30 minutos\n2 horas\n1 dia\n3 dias\n7 dias\n\nPermitir configuração personalizada.\n\nEstrutura conceitual:\n\n{\n\"amount\": 1,\n\"unit\": \"day\"\n}\n\nIMPORTANTE:\n\nNeste momento NÃO implementar o timer real.\n\nO objetivo é apenas armazenar corretamente a configuração.\n\nTambém preparar a possibilidade de futuramente verificar:\n\núltima mensagem enviada;\n\núltima mensagem recebida;\n\nquem enviou a última mensagem;\n\nconversa aberta;\n\nconversa encerrada.\n\nIsso será usado pelo motor de execução posteriormente.\n\nSegurança\n\nO gatilho só poderá observar eventos pertencentes à organização/workspace da automação.\n\nNão permitir que eventos de outro cliente iniciem uma automação.\n\nRegra importante\n\nUma alteração administrativa feita dentro do CRM NÃO deve ser interpretada automaticamente como resposta do lead.\n\nExemplo:\n\nUsuário abre conversa.\nUsuário edita lead.\nUsuário muda etapa.\n\nEssas ações não devem disparar:\n\nwhatsapp_message_received\n\nou:\n\nlead_replied\n\na menos que exista realmente uma mensagem recebida do lead.\n\nNÃO enviar nenhuma mensagem nesta etapa.\n\nAo finalizar, validar a configuração dos três gatilhos.' + \" (on element 'body' at '/src/routes/index.tsx:1')\"} (on element \"body\" at \"src/routes/index.tsx:1\")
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
