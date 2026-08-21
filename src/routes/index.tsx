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
      { property: "og:description", content: "Quiz, CRM, pipeline inteligente e tarefas do SDR em um só fluxo." },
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
      {"'IMPLEMENTAÇÃO DA AGENDA COMERCIAL — PARTE 1\n\nEstrutura, visão semanal e cards\n\nEstamos evoluindo o sistema Veazzy, que já possui Dashboard, CRM, Funil, Leads, Agendamentos, Calendário, Tarefas e Automações.\n\nNesta primeira etapa, implemente somente a nova área Agenda integrada à arquitetura existente.\n\nREGRAS IMPORTANTES\n\nNão recriar o CRM.\n\nNão alterar funcionalidades existentes.\n\nNão alterar Leads, Formulários, Quiz, Funis ou Automações.\n\nNão criar dados fictícios.\n\nUtilizar os dados reais já existentes no sistema.\n\nRespeitar o workspace atual.\n\nNenhum usuário pode visualizar dados de outro workspace.\n\nPreservar a identidade visual atual do Veazzy.\n\n1. NOVA ÁREA AGENDA\n\nAdicionar no menu lateral:\n\nDashboard\n\nCRM\n\nConversas\n\nFormulários\n\nAgendamentos\n\nFunis\n\nTarefas\n\nAgenda\n\nAutomações\n\nIntegrações\n\nConfigurações\n\nA Agenda deve ser uma área operacional comercial, não apenas um calendário.\n\n2. CABEÇALHO\n\nTítulo:\n\nAgenda comercial\n\nSubtítulo:\n\n\"Visualize suas reuniões, acompanhe seus leads e organize sua operação comercial.\"\n\nAdicionar:\n\nHoje\n\nSemana\n\nPróxima semana\n\nVoltar\n\nAvançar\n\nSeletor de período\n\nVisualizações:\n\nDia\n\nSemana\n\nA visualização padrão deve ser Semana.\n\n3. AGENDA SEMANAL\n\nCriar uma visualização semanal semelhante a uma agenda comercial.\n\nMostrar:\n\ndias da semana\n\nhorários\n\nreuniões posicionadas no horário correspondente\n\nCada reunião deve aparecer como um card.\n\nO card deve mostrar:\n\nhorário\n\nnome do lead\n\ntipo da reunião\n\nresponsável\n\nstatus\n\nExemplo:\n\n14:00\nReunião comercial\nRicardo Iorggio\nAgendada\n\n4. INFORMAÇÕES DO CARD\n\nExibir também, quando disponíveis:\n\nEmpresa\n\nOrigem\n\nServiço de interesse\n\nLink da reunião\n\nStatus possíveis:\n\nAgendada\n\nConfirmar reunião\n\nConfirmada\n\nEm andamento\n\nRealizada\n\nNo-show\n\nReagendada\n\nCancelada\n\nUsar badges discretos.\n\n5. FILTROS\n\nAdicionar filtros no topo:\n\nResponsável\n\nTodos\n\nUsuários disponíveis\n\nSDR\n\nCloser\n\nStatus\n\nTodos\n\nAgendada\n\nConfirmada\n\nRealizada\n\nNo-show\n\nReagendada\n\nCancelada\n\nTipo\n\nReunião comercial\n\nDiagnóstico\n\nApresentação\n\nFollow-up\n\nOutro\n\nPipeline\n\nPermitir selecionar o funil.\n\nOrigem\n\nMeta Ads\n\nGoogle Ads\n\nOrgânico\n\nIndicação\n\nManual\n\nOutros\n\nOs filtros devem atualizar a agenda em tempo real.\n\n6. MINHAS REUNIÕES\n\nAdicionar opção:\n\nMinhas reuniões\n\nQuando ativada, mostrar somente reuniões atribuídas ao usuário logado.\n\nGestores podem visualizar todas as reuniões.\n\nSDRs e vendedores podem visualizar somente suas próprias reuniões.\n\n7. DESIGN\n\nSeguir exatamente a identidade visual atual do Veazzy:\n\ninterface SaaS profissional\n\nfundo predominantemente branco\n\nbordas finas\n\ncards arredondados\n\ntipografia limpa\n\nbastante espaço em branco\n\ncinzas suaves\n\nverde/teal para ações principais\n\nvermelho para alertas\n\namarelo para atenção\n\nazul para informação\n\nevitar excesso de cores\n\nevitar sombras exageradas\n\nA Agenda deve parecer parte nativa do Veazzy.\n\n8. RESPONSIVIDADE\n\nDesktop:\n\nutilizar a largura disponível.\n\nTablet:\n\nadaptar as colunas.\n\nMobile:\n\ntransformar a agenda semanal em lista cronológica.\n\nNão criar uma interface excessivamente complexa.\n\nPriorizar velocidade, clareza e poucos cliques.\n\nAo finalizar esta etapa, não modificar nenhuma funcionalidade existente além da criação da nova área Agenda.' (on element 'body' at '/src/routes/index.tsx:1')"}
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
