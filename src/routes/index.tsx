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
{`Agora continue a implementação do módulo Financeiro.

IMPORTANTE:

Não altere funcionalidades existentes fora do Financeiro.

Não refaça o Overview ou Lançamentos que já foram implementados.

Apenas integre as novas funcionalidades às existentes.

Todos os dados devem ser persistidos no banco.

A RECEBER

Criar a página completa de contas a receber.

INDICADORES

Mostrar:

Total a receber

Todas as cobranças pendentes.

Vence hoje

Cobranças que vencem no dia atual.

Próximos 7 dias

Cobranças que vencerão nos próximos 7 dias.

Próximos 30 dias

Cobranças que vencerão nos próximos 30 dias.

Vencido

Cobranças que passaram da data de vencimento e ainda não foram pagas.

COBRANÇAS

Criar tabela com:

cliente

serviço

valor

vencimento

status

forma de pagamento

ações

Status:

Agendado

Pendente

Recebido

Vencido

Cancelado

AÇÕES

Permitir:

marcar como recebido

editar cobrança

cancelar cobrança

ver cliente

ver contrato

ver histórico

registrar pagamento

Quando uma cobrança for marcada como recebida:

atualizar cobrança

criar/atualizar lançamento financeiro

atualizar cliente

atualizar receita

atualizar saldo da conta

atualizar Overview

atualizar Fluxo de Caixa

registrar evento na Timeline

Evitar duplicação de lançamentos.

COBRANÇAS RECORRENTES

Permitir criar cobrança recorrente.

Campos:

cliente

serviço

valor

frequência

dia de vencimento

data inicial

data final opcional

conta

forma de pagamento

Frequências:

mensal

trimestral

semestral

anual

personalizada

Gerar automaticamente as próximas cobranças.

INADIMPLÊNCIA

Criar página específica para inadimplência.

CARDS

Mostrar:

total inadimplente

clientes inadimplentes

atraso médio

maior dívida

FAIXAS DE ATRASO

Classificar automaticamente:

1–7 dias

Atraso recente

8–15 dias

Atenção

16–30 dias

Crítico

30+ dias

Recuperação

CLIENTE INADIMPLENTE

Mostrar:

cliente

valor em aberto

dias de atraso

última cobrança

último pagamento

responsável

contrato

serviços ativos

Permitir abrir o histórico financeiro completo.

Botão:

Registrar pagamento.

DESPESAS

Criar página completa de despesas.

Botão:

Nova despesa

Campos:

descrição

valor

categoria

fornecedor

data de competência

vencimento

pagamento

conta

forma de pagamento

centro de custo

recorrência

anexo

observação

CATEGORIAS

Criar categorias padrão:

Pessoas

salários

freelancers

comissões

benefícios

Ferramentas

CRM

hospedagem

SaaS

IA

softwares

Operacional

contador

internet

telefone

escritório

Marketing

anúncios

criativos

eventos

Impostos

Outros

Permitir criar, editar e desativar categorias.

DESPESAS RECORRENTES

Permitir cadastrar despesas recorrentes.

Exemplo:

Google Workspace

R$ 350

Mensal

Dia 10

O sistema deve gerar automaticamente os próximos lançamentos.

INTEGRAÇÃO

Quando uma despesa for registrada:

Atualizar:

Lançamentos

Overview

Fluxo de Caixa

Timeline

Quando uma cobrança ficar vencida:

Atualizar:

A Receber

Inadimplência

Overview

Timeline

Finalize esta etapa somente quando A Receber, Inadimplência e Despesas estiverem funcionais.`}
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
