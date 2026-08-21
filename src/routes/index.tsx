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
        {'Agora vamos implementar a funcionalidade de CRIAR UMA AUTOMAÇÃO dentro da aba Automações.\n\nIMPORTANTE:\n\nA Etapa 1 criou a estrutura de dados.\n\nA Etapa 2 criou a interface principal.\n\nAgora o usuário deverá conseguir clicar em:\n\n\"+ Criar automação\"\n\ne iniciar o processo de criação.\n\nNÃO implemente ainda o construtor visual de etapas.\n\nNÃO implemente ainda o motor de execução.\n\nNÃO envie mensagens.\n\nA criação deve inicialmente configurar apenas os dados principais da automação.\n\nAo clicar em \"+ Criar automação\", abrir uma interface apropriada para criação.\n\nPode ser um modal grande, drawer ou página dedicada, desde que siga o padrão visual atual do CRM.\n\nPreferência:\n\nUtilizar uma tela/modal ampla, com boa área para configuração, sem transformar a criação em um pequeno modal apertado.\n\nA estrutura deverá possuir:\n\nCabeçalho\n\nTítulo:\n\n\"Criar automação\"\n\nDescrição:\n\n\"Configure uma nova automação para seus processos comerciais.\"\n\nFormulário\n\nCampos:\n\nNome da automação\n\nDescrição\n\nCategoria\n\nStatus inicial\n\nNavegação\n\nPreparar uma estrutura de configuração em etapas/seções:\n\nInformações\nGatilho\nExecução\nWhatsApp\nFluxo\n\nNesta etapa, somente \"Informações\" precisa estar completamente funcional.\n\nAs demais podem aparecer como etapas futuras/desabilitadas ou preparadas visualmente.\n\nBotões\n\n\"Cancelar\"\n\n\"Salvar automação\"\n\nAo cancelar:\n\nnão criar registro;\n\nretornar à lista;\n\npreservar filtros da página anterior.\n\nAo salvar:\n\nvalidar formulário;\n\ncriar registro em automation_flows;\n\nassociar à organização/workspace atual;\n\ndefinir created_by como usuário atual;\n\nretornar para a visualização da automação.\n\nIMPORTANTE:\n\nNão criar automaticamente nenhuma etapa ainda.\n\nA automação deverá nascer sem etapas até que o construtor seja implementado na Etapa 5.\n\nNão criar gatilho falso.\n\nNão criar mensagem automática.\n\nNão iniciar nenhuma execução.\n\nApós salvar, mostrar toast:\n\n\"Automação criada com sucesso.\"\n\nAo finalizar, testar criação e cancelamento.' + " (on element 'body' at '/src/routes/index.tsx:1')"}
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
