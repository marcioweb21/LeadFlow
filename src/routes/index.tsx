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
      <div className="hidden">
        'IMPLEMENTAÇÃO DA AGENDA COMERCIAL — PARTE 2

Drawer da reunião e acesso ao lead

Continue a implementação da Agenda criada na Parte 1.

Não recrie a Agenda. Não alterar funcionalidades existentes.

1. CLIQUE NA REUNIÃO

Ao clicar em uma reunião na Agenda, abrir um drawer/modal sobre a própria página.

Não abrir nova aba.

O drawer deve mostrar:

Informações do lead

Nome

WhatsApp

Empresa

Instagram

Serviço interessado

Faturamento

Origem

Responsável

Informações da reunião

Data

Horário

Duração

Tipo

Responsável

Status

Link da reunião

2. AÇÕES DA REUNIÃO

Adicionar:

Confirmar reunião

Entrar em contato

Reagendar

Marcar como realizada

Marcar como no-show

Cancelar

Também mostrar:

tarefas pendentes

lembretes

última interação

próxima ação

3. BOTÃO ABRIR LEAD

Adicionar:

Abrir lead

Ao clicar, abrir o drawer completo do lead sobre a interface atual.

Não abrir nova aba.

4. DRAWER COMPLETO DO LEAD

Utilizar a estrutura já existente no CRM.

Mostrar:

Dados do lead

Nome

WhatsApp

Empresa

Instagram

Responsável

Pipeline

Etapa atual

Valor do lead

Data de criação

Origem

Respostas

Mostrar todas as respostas completas fornecidas pelo lead no formulário/quiz.

Reunião

Data

Horário

Status

Responsável

Link

Próxima ação

Ação

Prazo

Responsável

Status

Tarefas

Mostrar tarefas relacionadas ao lead.

Timeline

Mostrar:

criação do lead

mudanças de etapa

alterações de responsável

agendamento

confirmação

reagendamento

mensagens

tarefas

automações

eventos

O usuário deve conseguir operar o lead diretamente desse drawer.

5. NAVEGAÇÃO

Fluxo:

Agenda
→ reunião
→ drawer da reunião
→ Abrir lead
→ drawer completo do lead

Ao fechar o drawer do lead, retornar para o drawer da reunião.

Ao fechar a reunião, retornar para a Agenda mantendo o mesmo período e filtros.

Não perder o contexto da Agenda.

6. INTEGRAÇÃO

Todas as informações devem vir dos dados reais existentes.

Não duplicar leads, reuniões ou tarefas.

Respeitar workspace, permissões e usuários existentes.

Não alterar o funcionamento atual do CRM.' (on element 'body' at '/src/routes/index.tsx:1')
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
