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
        'Quero fazer um refinamento visual no Sidebar de Detalhes do Lead que acabamos de implementar.\n\nIMPORTANTE: não recrie o sidebar e não altere funcionalidades. Apenas ajuste o layout atual para seguir exatamente a descrição abaixo.\n\nREFERÊNCIA VISUAL\n\nO sidebar aparece fixado no lado direito da tela, sobre a Pipeline Kanban.\n\nEle ocupa aproximadamente 38% a 40% da largura da viewport.\n\nA Pipeline continua visível atrás dele, mas recebe um overlay cinza/translúcido.\n\nO sidebar:\n\npossui fundo branco;\n\nocupa toda a altura da tela;\n\npossui uma sombra/borda discreta no lado esquerdo;\n\nnão altera o tamanho das colunas do Kanban;\n\nparece um painel lateral de CRM, não uma nova página.\n\nESTRUTURA\n\nOrganizar o sidebar em:\n\nHEADER FIXO\n↓\nCONTEÚDO SCROLLÁVEL\n↓\nFOOTER FIXO\n\nSomente o conteúdo central deve possuir scroll.\n\nO header e footer permanecem fixos.\n\nHEADER\n\nO header deve ser compacto, aproximadamente 80px de altura.\n\nNa primeira linha:\n\nAline Germano\n\nAo lado:\n\nbadge vermelho:\n\nDesqualificado\n\nDepois:\n\nScore 0 a 19\n\nO nome deve ter maior destaque.\n\nO badge deve ser pequeno, arredondado e vermelho claro.\n\nAÇÕES DO HEADER\n\nNo canto superior direito:\n\nEditar — ícone de lápis\n\nExpandir — ícone fullscreen\n\nMenu — três pontos verticais\n\nFechar — X\n\nOs controles devem ser pequenos e discretos.\n\nORIGEM\n\nAbaixo do nome, mostrar uma linha compacta:\n\nFacebook\n\nCampanha Verão 2026\n\nCriado em 18/08/2026 às 10:23\n\nUtilizar pequenos ícones antes das informações.\n\nO texto deve ser pequeno e cinza.\n\nESTILO\n\nUsar:\n\nfundo branco;\n\ntexto quase preto;\n\ntexto secundário cinza;\n\nbordas muito claras;\n\ncantos arredondados;\n\nsombras discretas;\n\nespaçamento compacto;\n\naparência moderna de SaaS.\n\nNão usar sombras fortes ou elementos gigantes.\n\nIMPORTANTE\n\nNão alterar:\n\nPipeline;\n\nKanban;\n\nbanco;\n\nscore;\n\nstatus;\n\nintegrações;\n\nregras existentes.\n\nApenas ajuste a aparência e o layout do sidebar existente.\n\nPrimeiro finalize somente esta parte antes de fazer alterações nas demais áreas.' (on element 'body' at '/src/routes/index.tsx:1')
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