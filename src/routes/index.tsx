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
        {`ETAPA 9 — CENTRAL DE ERROS DAS AUTOMAÇÕES

Agora criar uma visão centralizada dos erros.

Dentro da aba Automações adicionar:

"Erros"

================================

OBJETIVO

Permitir identificar rapidamente:

- quais automações estão falhando;

- quais leads foram afetados;

- qual step falhou;

- qual foi o erro;

- se haverá retry.

================================

CARD

"Falhas recentes"

Mostrar quantidade nas últimas:

24 horas.

================================

LISTA

Colunas:

Automação

Lead

Step

Erro

Tentativas

Última tentativa

Próxima tentativa

Status

================================

EXEMPLO

Follow-up 2

João Silva

WhatsApp

Número inválido

2/3

16:42

16:52

Retry agendado

================================

TIPOS

Classificar:

WhatsApp

Agendamento

Condição

Dados

Sistema

Integração

================================

SEVERIDADE

Preparar:

Baixa

Média

Alta

Crítica

================================

FILTROS

Automação

Tipo

Status

Período

Severidade

================================

AÇÕES

Abrir execução

Ver lead

Tentar novamente

Ignorar

================================

RETRY MANUAL

Ao clicar:

"Tentar novamente"

NÃO executar duas vezes se já existir uma tentativa pendente.

Criar nova tentativa somente quando seguro.

================================

ERRO RESOLVIDO

Permitir marcar:

Resolvido

Mas NÃO apagar o histórico original.

================================

CONTADOR

Mostrar:

"8 falhas"

Ao resolver:

"7 falhas"

Mas manter o registro histórico.

================================

ALERTA

Se houver aumento anormal de falhas:

mostrar aviso no dashboard.

Exemplo:

"Falhas de WhatsApp aumentaram 240% nas últimas 24h."

Não implementar inteligência estatística complexa agora.

Preparar arquitetura para métricas futuras.

================================

IMPORTANTE

Erros precisam ser acionáveis.

O usuário deve conseguir sair de:

"Tem erro"

para:

"Qual automação?"

"Qual lead?"

"Qual step?"

"Qual causa?"

"O que posso fazer?"`}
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
