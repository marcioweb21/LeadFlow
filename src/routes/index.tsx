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
        {'Quero começar a implementação de uma nova arquitetura de AUTOMAÇÕES no meu CRM.\n\nIMPORTANTE:\n\nAntes de criar qualquer tabela, coluna, componente ou lógica nova, faça uma AUDITORIA COMPLETA da estrutura atual do projeto.\n\nO CRM já está funcionando e possui funcionalidades existentes. NÃO recrie o projeto do zero e NÃO substitua estruturas existentes sem necessidade.\n\nO objetivo desta primeira etapa é somente entender a arquitetura atual e preparar a implementação de automações de forma compatível com o que já existe.\n\nAnalise principalmente:\n\nEstrutura atual do Supabase\n\nTabelas existentes\n\nRelacionamentos entre tabelas\n\nEstrutura de leads\n\nEstrutura de pipelines\n\nEstrutura de etapas do pipeline\n\nEstrutura de usuários/equipe\n\nEstrutura de responsáveis pelos leads\n\nEstrutura de conversas\n\nEstrutura de mensagens\n\nIntegração atual com WhatsApp\n\nEstrutura de agendamentos/reuniões\n\nEstrutura de tarefas\n\nEstrutura de tags\n\nEstrutura de campos personalizados\n\nSistema atual de autenticação\n\nSistema atual de permissões/RLS\n\nEventuais sistemas existentes de notificações\n\nEventuais sistemas existentes de jobs, filas, cron ou tarefas agendadas\n\nQualquer estrutura existente relacionada a automações ou follow-ups\n\nTambém identifique se já existem tabelas ou componentes que possam ser reutilizados para:\n\nmensagens;\n\ntemplates;\n\nconversas;\n\nWhatsApp;\n\nagendamentos;\n\ntarefas;\n\npipeline;\n\netapas;\n\nresponsáveis;\n\nhistórico;\n\nlogs.\n\nNÃO crie estruturas duplicadas caso já exista uma estrutura adequada.\n\nAo final desta etapa, apresente uma análise interna da arquitetura encontrada e determine:\n\nquais tabelas existentes serão reutilizadas;\n\nquais tabelas precisam ser criadas;\n\nquais relacionamentos serão necessários;\n\nquais estruturas NÃO devem ser alteradas;\n\nquais riscos de compatibilidade existem;\n\nquais partes da arquitetura atual precisam ser preservadas.\n\nIMPORTANTE:\n\nNão altere funcionalidades existentes nesta etapa.\n\nNão altere o layout atual do CRM.\n\nNão altere o comportamento atual do WhatsApp.\n\nNão implemente ainda o construtor visual de automações.\n\nNão implemente ainda o motor de execução.\n\nNão envie mensagens.\n\nNão execute nenhuma automação.\n\nO objetivo deste prompt é exclusivamente realizar a auditoria arquitetural e preparar a implementação segura da nova estrutura.\n\nDepois da auditoria, deixe o projeto pronto para receber os próximos blocos desta etapa.'} (on element 'body' at '/src/routes/index.tsx:1')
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
