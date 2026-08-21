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
{`Finalize o módulo Financeiro da agência.

Não altere funcionalidades existentes fora do Financeiro.

Não refaça as páginas anteriores.

Apenas complete as funcionalidades restantes e faça a integração final entre todas as áreas.

APROVAÇÕES

Criar central de aprovações.

Mostrar:

descrição

solicitante

categoria

valor

data

vencimento

status

Ações:

APROVAR

RECUSAR

VER DETALHES

Tipos:

despesas

reembolsos

descontos

estornos

pagamentos extraordinários

cancelamentos

alterações financeiras

Registrar:

solicitante

aprovador

data/hora

observação

CHURN

Criar página de análise de churn.

CARDS

Mostrar:

Churn de clientes

Churn de receita

Clientes cancelados

MRR perdido

TABELA

Mostrar:

Cliente

MRR

Data de entrada

Data de cancelamento

Tempo como cliente

Motivo

MRR perdido

MOTIVOS

Criar:

Preço

Resultado

Cliente internalizou

Falta de orçamento

Atendimento

Mudança de estratégia

Concorrência

Outro

Permitir novos motivos.

MÉTRICAS

Mostrar:

MRR perdido por churn

Churn por motivo

Churn por serviço

Churn por responsável

Tempo médio até cancelamento

LTV médio

TIMELINE

Criar timeline financeira global.

Registrar automaticamente:

nova cobrança

pagamento

despesa

lançamento

aprovação

inadimplência

cancelamento

alteração de contrato

estorno

Exemplo:

09:00

Cliente ABC ficou inadimplente

R$ 2.500

10:30

Cliente XYZ realizou pagamento

R$ 3.000

14:00

Nova despesa aguardando aprovação

R$ 1.200

FILTROS

Permitir:

Todos

Receitas

Despesas

Pagamentos

Cobranças

Inadimplência

Churn

Aprovações

INTEGRAÇÃO FINAL

Garantir que todas as áreas compartilhem os mesmos dados.

PAGAMENTO

Quando pagamento for registrado:

Pagamento recebido

↓

Atualizar cobrança

↓

Criar/atualizar lançamento

↓

Atualizar cliente

↓

Atualizar conta

↓

Atualizar receita

↓

Atualizar MRR quando aplicável

↓

Atualizar Overview

↓

Atualizar Fluxo de Caixa

↓

Registrar Timeline

COBRANÇA VENCIDA

Cobrança vence sem pagamento:

↓

Status vencido

↓

A Receber

↓

Inadimplência

↓

Overview

↓

Timeline

CLIENTE CANCELADO

Cliente cancelado:

↓

Finalizar recorrência

↓

Registrar churn

↓

Calcular MRR perdido

↓

Atualizar receita projetada

↓

Atualizar Overview

↓

Timeline

PERMISSÕES

Criar permissões específicas:

visualizar financeiro

criar lançamento

editar lançamento

excluir lançamento

criar despesa

aprovar despesa

visualizar salários

visualizar lucro

gerenciar contas

gerenciar clientes financeiros

Respeitar o sistema de usuários/permissões já existente.

CONFIGURAÇÕES

Criar dentro das configurações financeiras:

categorias

contas

formas de pagamento

centros de custo

motivos de churn

regras de aprovação

recorrências

permissões

REGRAS FINAIS

Não duplicar clientes.

Não duplicar lançamentos.

Não utilizar dados mockados.

Todos os dados devem vir do banco.

Toda alteração deve atualizar os indicadores relacionados.

Todas as páginas devem possuir:

loading

empty state

error state

success state

Ações destrutivas devem exigir confirmação.

Manter o design atual da aplicação.

Manter sidebar atual.

Manter tipografia, espaçamento, ícones, bordas e componentes existentes.

O objetivo final é ter um Financeiro completo para uma agência de marketing, no qual:

Clientes → Contratos → Cobranças → Recebimentos → Receita → MRR → Despesas → Caixa → Lucro → Inadimplência → Churn

estejam todos conectados e utilizando a mesma fonte de dados.`}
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
