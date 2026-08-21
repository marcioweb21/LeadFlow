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
        {`Agora faça o refinamento final do sidebar de detalhes do lead.

O objetivo desta etapa é deixar o resultado visualmente muito próximo do print anexado e garantir que a experiência esteja consistente.

Não adicionar novas funcionalidades nesta etapa.

1. FIDELIDADE VISUAL

Compare a implementação atual com o print.

Ajustar:

largura;

altura;

espaçamentos;

padding;

margem;

tipografia;

tamanho dos títulos;

tamanho dos labels;

tamanho dos ícones;

border-radius;

bordas;

sombras;

badges;

cores;

alinhamento;

distância entre cards;

tabs;

footer;

header.

Evitar excesso de espaço vazio.

O sidebar deve parecer compacto e profissional, como no print.

2. SCROLL

Garantir a seguinte arquitetura:

Pipeline:

scroll independente

Sidebar:

scroll independente

Dentro do sidebar:

HEADER → FIXO

CONTEÚDO → SCROLL

FOOTER → FIXO

Não permitir:

scroll duplo desnecessário;

scroll horizontal;

footer movimentando;

header movimentando;

Pipeline movimentando junto com sidebar.

3. PERFORMANCE

Verificar se abrir um lead:

não recarrega a página;

não refaz queries desnecessárias;

não causa flickering;

não cria múltiplas instâncias do sidebar;

não mantém dados do lead anterior.

Ao trocar de lead:

limpar estado anterior;

carregar dados do novo lead;

manter sidebar aberto.

4. ESTADOS

Criar tratamento visual para:

Loading

Mostrar skeleton/loading enquanto os dados carregam.

Erro

Mostrar mensagem amigável caso os dados não possam ser carregados.

Sem dados

Mostrar estado vazio quando:

não houver reunião;

não houver tarefas;

não houver notas;

não houver atividades;

não houver respostas.

Não mostrar campos quebrados ou undefined.

5. RESPONSIVIDADE

Testar:

desktop grande;

desktop médio;

tablet;

mobile.

Garantir:

nenhum overflow horizontal;

textos não quebrando o layout;

botões acessíveis;

footer funcional;

header funcional.

6. INTEGRIDADE DO SISTEMA

Verificar que o novo sidebar não alterou:

Pipeline;

Kanban;

score;

quiz;

tracking;

UTMs;

WhatsApp;

tarefas;

calendário;

reuniões;

automações;

histórico;

usuários;

permissões.

7. TESTE COMPLETO

Executar este fluxo:

Abrir CRM.

Abrir Pipeline.

Clicar em um lead.

Abrir sidebar.

Verificar informações.

Rolar sidebar.

Confirmar que Pipeline permanece independente.

Trocar aba.

Abrir respostas do quiz.

Abrir atividades.

Abrir tarefas.

Abrir notas.

Abrir histórico.

Alterar responsável.

Alterar valor.

Alterar etapa.

Criar tarefa.

Agendar reunião.

Abrir WhatsApp.

Fechar sidebar.

Abrir outro lead.

Confirmar que nenhum dado do lead anterior permanece.

REGRA FINAL

Não faça refatorações desnecessárias no restante do sistema.

Não reescreva componentes que já funcionam.

Não substitua integrações existentes.

Não crie estruturas duplicadas.

Faça somente os ajustes necessários para que o sidebar fique:

fiel ao print + funcional + performático + integrado ao CRM existente.

Ao finalizar, informe objetivamente:

quais arquivos/componentes foram alterados;

quais funcionalidades foram reutilizadas;

quais funcionalidades foram novas;

quais testes foram executados;

se existe algum ponto que precisa de atenção.`}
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
