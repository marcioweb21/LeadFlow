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
        {`Quero atualizar o popup/sidebar de detalhes do lead da Pipeline Inteligente.

Use o print anexado como referência visual principal. O resultado deve ficar o mais fiel possível ao layout apresentado.

Nesta primeira etapa, NÃO implemente todas as funcionalidades internas. Quero primeiro construir corretamente a estrutura visual e o comportamento base do sidebar.

OBJETIVO

Ao clicar em um lead no Kanban da Pipeline, abrir um sidebar lateral pela direita.

O sidebar deve:

abrir sobre a Pipeline atual;

ocupar aproximadamente 40% da largura da tela no desktop;

possuir overlay escuro/translúcido sobre a Pipeline;

manter a Pipeline visível ao fundo;

entrar com uma animação suave pela direita;

possuir botão de fechar;

não navegar para outra página;

não recarregar a página;

não alterar a largura das colunas da Pipeline.

ESTRUTURA

Criar três áreas principais:

Header fixo

Conteúdo central com scroll independente

Footer fixo com ações

Estrutura:

HEADER
↓
CONTEÚDO SCROLLÁVEL
↓
FOOTER FIXO

HEADER

Criar header semelhante ao print.

Mostrar:

nome do lead;

badge de status;

score;

origem;

campanha;

data de criação.

No canto direito:

editar;

expandir;

menu;

fechar.

O header deve permanecer fixo durante o scroll.

CONTEÚDO

Criar uma área central com:

overflow-y: auto

Essa deve ser a única área responsável pela rolagem interna do sidebar.

O scroll do sidebar não pode movimentar a Pipeline.

Evitar múltiplos containers com overflow.

FOOTER

Criar uma barra inferior fixa.

Por enquanto, criar apenas os espaços dos botões:

Enviar WhatsApp

Ligar

Criar tarefa

Agendar reunião

Desqualificar

Nesta etapa os botões podem utilizar as funções existentes ou placeholders visuais, caso a integração ainda não seja implementada.

IMPORTANTE

Não alterar a arquitetura existente da Pipeline.

Não recriar o sistema de leads.

Não criar uma nova tabela.

Não duplicar componentes existentes.

Primeiro analise como o clique no lead já funciona e aproveite o estado existente.

O sidebar deve receber o ID do lead selecionado e carregar os dados do lead atual.

RESPONSIVIDADE

Desktop:

largura aproximada de 40vw;

largura máxima para manter boa leitura.

Tablet:

aumentar proporcionalmente a largura.

Mobile:

utilizar praticamente toda a largura;

preservar header e footer.

CRITÉRIO DE ACEITE

Antes de finalizar, testar:

clicar em um lead;

sidebar abrir;

fechar sidebar;

abrir outro lead;

rolar sidebar;

confirmar que a Pipeline não rola junto;

confirmar que header continua fixo;

confirmar que footer continua fixo.

Nesta etapa, priorize exclusivamente a estrutura, posicionamento, scroll independente e fidelidade visual ao print.

Não avance para funcionalidades complexas ainda.`}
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
