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
        {`ETAPA 5 — CONSTRUTOR VISUAL DE FLUXOS

Agora vamos implementar o CONSTRUTOR VISUAL DE FLUXOS das automações.

A estrutura de dados das automações, etapas e gatilhos já foi criada nas etapas anteriores.

Agora precisamos permitir que o usuário monte visualmente uma automação.

IMPORTANTE:

NÃO recrie o CRM.

NÃO altere o sistema de pipelines.

NÃO altere o sistema atual de WhatsApp.

NÃO altere o sistema de agendamentos.

NÃO implemente ainda o motor de execução.

NÃO envie mensagens reais.

NÃO execute delays reais.

NÃO crie workers ou cron nesta etapa.

O objetivo é construir o EDITOR VISUAL.

A experiência deve ser semelhante a um workflow builder moderno.

A tela deverá possuir três áreas principais:

1. BARRA SUPERIOR

2. CANVAS CENTRAL

3. PAINEL LATERAL DE CONFIGURAÇÃO

ESTRUTURA:

BARRA SUPERIOR:

← Voltar

Nome da automação

Status:

Rascunho / Ativa / Pausada

Botões:

"Testar"

"Salvar"

"Ativar"

O botão "Testar" nesta etapa pode apenas validar o fluxo. Não executar mensagens reais.

CANVAS:

Área grande central onde o fluxo será representado.

PAINEL LATERAL:

Quando nenhuma etapa estiver selecionada:

mostrar:

"Selecione uma etapa para configurar"

Quando uma etapa for selecionada:

mostrar suas configurações.

O canvas deverá possuir:

- zoom;

- pan;

- rolagem independente;

- conexões visuais;

- nós/cards;

- indicação clara do fluxo.

A página inteira não deve rolar de maneira inadequada enquanto o usuário estiver trabalhando no canvas.

O canvas deverá ocupar o espaço disponível da área principal.

A barra superior deve permanecer fixa.

O painel lateral deve possuir rolagem própria.

A arquitetura visual deve ser preparada para suportar fluxos grandes.

Exemplo:

Gatilho

↓

Aguardar 5 minutos

↓

WhatsApp

↓

Aguardar 1 dia

↓

Condição

↙        ↘

SIM       NÃO

↓          ↓

WhatsApp   Encerrar

IMPORTANTE:

Nesta primeira implementação, o editor deve consumir as automation_steps existentes.

Não criar uma segunda estrutura paralela de etapas somente para o frontend.

O banco deve continuar sendo a fonte de verdade.

Ao finalizar este bloco, a tela do editor deverá existir e conseguir carregar uma automação existente.` + " (on element 'body' at '/src/routes/index.tsx:1') (on element \"body\" at \"src/routes/index.tsx:1\")"}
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
