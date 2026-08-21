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
        {`Quero alterar a estrutura de rolagem do sistema para separar completamente o Sidebar da área principal de conteúdo.

Objetivo

Quero que o Sidebar e a tela principal tenham rolagens independentes.

O Sidebar deve ter sua própria rolagem vertical.

A área de conteúdo ao lado deve ter sua própria rolagem vertical.

O body/janela principal não deve criar uma terceira rolagem.

O Sidebar deve permanecer fixo na lateral enquanto o usuário navega pelo conteúdo.

A área principal deve continuar ocupando todo o espaço disponível ao lado do Sidebar.

Comportamento esperado

Estrutura:

┌──────────────────┬────────────────────────────────────────────┐
│                  │                                            │
│     SIDEBAR      │             ÁREA PRINCIPAL                │
│                  │                                            │
│   ↕ rolagem      │             ↕ rolagem                     │
│   independente   │             independente                  │
│                  │                                            │
│                  │                                            │
└──────────────────┴────────────────────────────────────────────┘



Quando eu rolar o mouse sobre o Sidebar:

Apenas o Sidebar deve rolar.

A área principal não deve se mover.

Quando eu rolar o mouse sobre a área principal:

Apenas a área principal deve rolar.

O Sidebar não deve se mover.

Requisitos técnicos

Ajuste a arquitetura de layout para utilizar uma estrutura semelhante a:

.app {
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  height: 100vh;
  overflow-y: auto;
  flex-shrink: 0;
}

.main-content {
  height: 100vh;
  overflow-y: auto;
  flex: 1;
}



Se o projeto utilizar Tailwind, aplicar o equivalente com classes como:

h-screen
overflow-hidden
overflow-y-auto
flex
flex-1
shrink-0



Importante

Não quero simplesmente aplicar position: fixed no Sidebar sem corrigir a estrutura de scroll.

A hierarquia de layout deve garantir que:

O container principal ocupe exatamente 100vh.

O body não tenha rolagem vertical desnecessária.

O Sidebar tenha overflow-y-auto.

A área principal tenha overflow-y-auto.

Os dois containers tenham altura independente.

O conteúdo da área principal não altere a altura do Sidebar.

O Sidebar não acompanhe a rolagem da área principal.

Não sejam criadas barras de rolagem duplicadas ou triplas.

O comportamento atual de navegação, responsividade e componentes existentes seja preservado.

Responsividade

No desktop, manter:

Sidebar | Área Principal



No mobile, preservar o comportamento atual do sistema, incluindo menu mobile/drawer caso já exista.

Não remover funcionalidades existentes.

Header da área principal

Se existir um header/topbar dentro da área principal, ele deve continuar funcionando corretamente e não deve fazer com que o Sidebar seja afetado pela rolagem da página principal.

Critério de aceitação

Considere a implementação correta somente se:

Consigo rolar o Sidebar sem mover a área principal.

Consigo rolar a área principal sem mover o Sidebar.

Não existe uma terceira barra de rolagem no body.

O Sidebar ocupa toda a altura disponível da tela.

A área principal ocupa todo o espaço restante.

Não há overflow horizontal inesperado.

A solução funciona nas páginas existentes do sistema.

Nenhuma funcionalidade, rota, componente ou lógica existente deve ser removida ou quebrada.

Antes de finalizar, teste diferentes páginas com bastante conteúdo para garantir que o comportamento de scroll independente está funcionando corretamente.`}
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
