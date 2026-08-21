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
        {`Agora continue a implementação do sidebar existente.

Não recrie o componente.

Nesta etapa vamos implementar a área inferior do sidebar, seguindo fielmente o print.

ABAS

Criar as seguintes abas:

Respostas do Quiz

Atividades

Tarefas

Notas

Histórico

A aba padrão ao abrir um lead deve ser:

Respostas do Quiz

A aba ativa deve possuir:

texto destacado;

linha inferior;

aparência semelhante ao print.

RESPOSTAS DO QUIZ

Mostrar as respostas reais do quiz daquele lead.

Cada pergunta deve ser exibida em um card.

Estrutura:

Pergunta

Resposta

Exemplo:

Qual o tamanho aproximado da área?

Entre 100 e 200m²

Outro:

Qual o investimento previsto para este projeto?

Entre R$ 5.000 e R$ 10.000

Regras:

utilizar dados reais;

preservar ordem original;

mostrar todas as perguntas;

não criar respostas fictícias;

não truncar informações importantes;

permitir scroll pelo container principal.

ATIVIDADES

Criar timeline das atividades reais do lead.

Exibir:

evento;

descrição;

usuário responsável;

data;

horário.

Exemplos:

Lead criado

Lead movido para outra etapa

Reunião agendada

Valor alterado

Responsável alterado

Criar botão:

Ver todas as atividades

Utilizar o histórico/atividade já existente.

Não criar uma segunda fonte de dados.

TAREFAS

Mostrar tarefas vinculadas ao lead.

Cada tarefa deve mostrar:

título;

responsável;

data;

horário;

status;

prioridade.

Adicionar:

Criar tarefa

Ao clicar, abrir o sistema de criação de tarefa já existente.

Permitir concluir tarefas diretamente quando a arquitetura atual permitir.

NOTAS

Criar uma área para notas internas.

Mostrar:

conteúdo;

autor;

data;

horário.

Adicionar opção:

Nova nota

Salvar a nota vinculada ao lead.

Utilizar a estrutura existente se já houver.

HISTÓRICO

Mostrar uma timeline de alterações importantes.

Exemplos:

Lead criado;

responsável alterado;

etapa alterada;

status alterado;

valor alterado;

reunião criada;

reunião alterada;

tarefa criada;

tarefa concluída;

nota adicionada.

Cada item deve mostrar:

ação;

usuário;

data;

horário.

UX

As abas devem trocar apenas o conteúdo inferior.

Não recarregar a página.

Não fechar o sidebar.

Não perder o lead selecionado.

Não alterar a Pipeline.

O scroll deve continuar sendo independente.

CRITÉRIO DE ACEITE

Testar:

abrir lead;

abrir Respostas do Quiz;

trocar para Atividades;

trocar para Tarefas;

trocar para Notas;

trocar para Histórico;

voltar para Respostas;

confirmar que o lead continua correto;

confirmar que os dados são reais;

confirmar que o sidebar continua com scroll independente.`}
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
