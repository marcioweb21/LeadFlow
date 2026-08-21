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
        {`ETAPA 9 — VALIDAÇÃO COMPLETA DO MONITORAMENTO

Agora testar toda a camada de monitoramento.

================================

TESTE 1

Criar automação ativa.

Verificar:

AUTOMAÇÕES ATIVAS +1

================================

TESTE 2

Colocar lead dentro da automação.

Verificar:

LEADS EM AUTOMAÇÃO +1

================================

TESTE 3

Executar step.

Verificar:

EXECUÇÕES +1

================================

TESTE 4

Colocar execução em waiting.

Verificar:

AGUARDANDO +1

================================

TESTE 5

Executar com sucesso.

Verificar:

status = completed

================================

TESTE 6

Simular erro.

Verificar:

status = failed

Falha aparece no dashboard.

================================

TESTE 7

Abrir execução.

Verificar timeline:

Trigger

↓

Step 1

↓

Step 2

↓

Step 3

================================

TESTE 8

Abrir condição.

Verificar:

caminho escolhido.

================================

TESTE 9

Abrir WhatsApp.

Verificar:

número utilizado;

mensagem;

message ID;

resultado.

================================

TESTE 10

Simular retry.

Verificar:

attempts atualizado.

================================

TESTE 11

Simular automação pausada.

Verificar:

novos enrollments não entram.

================================

TESTE 12

Arquivar automação.

Verificar:

histórico permanece.

================================

TESTE 13

Renomear automação.

Verificar:

histórico antigo permanece identificável.

================================

TESTE 14

Filtrar:

Falhas

Verificar somente executions failed.

================================

TESTE 15

Filtrar:

Aguardando

Verificar somente executions waiting.

================================

TESTE 16

Buscar por lead.

Verificar:

todas as executions daquele lead.

================================

TESTE 17

REGRESSÃO

Testar:

- Leads

- Pipeline

- WhatsApp

- Conversas

- Agendamentos

- Tarefas

- Dashboard

- Automações

Nada existente pode ser quebrado.

================================

RESULTADO ESPERADO

Ao finalizar esta etapa, a aba Automações deverá permitir:

CRIAR

↓

ATIVAR

↓

EXECUTAR

↓

ACOMPANHAR

↓

INVESTIGAR

↓

CORRIGIR

O usuário deverá conseguir saber:

"Quantos leads estão nas minhas automações?"

"Qual automação está funcionando?"

"Qual está falhando?"

"Qual lead está aguardando?"

"Qual será a próxima ação?"

"Qual mensagem foi enviada?"

"Por que uma mensagem falhou?"

"Qual caminho da automação o lead percorreu?"

================================

IMPORTANTE

Não implementar ainda:

- notificações automáticas de erro;

- relatórios avançados;

- métricas comerciais avançadas;

- A/B testing;

- otimização automática.

Esses recursos ficarão para etapas posteriores.

A próxima etapa será:

ETAPA 10 — AUTOMAÇÕES DE AGENDAMENTO, CONFIRMAÇÃO E LEMBRETES.

Nela vamos estruturar especificamente os funis que você mencionou:

CONFIRMAÇÃO DE AGENDAMENTO

LEMBRETE 24H

LEMBRETE 1H

LEMBRETE 15MIN

NO-SHOW

PÓS-REUNIÃO

sem misturar isso com os funis normais de follow-up.`}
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
