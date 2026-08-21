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
{`Quero implementar o primeiro módulo do novo Financeiro da agência.

IMPORTANTE:

Não altere nenhuma funcionalidade que já esteja funcionando fora do módulo Financeiro.

Não modifique o CRM, funis, leads, formulários ou outras áreas existentes.

Preserve o design system atual da aplicação.

Utilize a imagem de referência anexada anteriormente como referência para o menu lateral.

Não utilize dados mockados como solução final.

As informações precisam ser persistidas no banco de dados.

Antes de criar novas tabelas, verifique a estrutura atual do banco e reutilize entidades existentes quando fizer sentido.

MENU FINANCEIRO

Manter esta estrutura:

FINANCEIRO

Overview

Aprovações

Lançamentos

A Receber

Inadimplência

Fluxo de Caixa

Despesas

Clientes

Churn

Timeline

Nesta primeira etapa, implemente apenas:

Overview

Lançamentos

Não implemente ainda as outras páginas.

OVERVIEW

Transforme o Overview em um dashboard financeiro real da agência.

CARDS

Criar os seguintes cards:

Faturamento do mês

Mostrar:

receita contratada

receita recebida

comparação com mês anterior

percentual de crescimento

MRR

Mostrar a receita recorrente mensal dos clientes ativos.

A Receber

Mostrar:

total pendente

total vencido

próximos vencimentos

Despesas

Mostrar:

despesas do mês

despesas fixas

despesas variáveis

Lucro Líquido

Calcular:

Receita recebida - despesas pagas

Mostrar também a margem líquida.

Saldo Atual

Mostrar o saldo consolidado das contas financeiras cadastradas.

GRÁFICO RECEITA X DESPESAS

Criar gráfico com:

receitas

despesas

lucro

Permitir períodos:

7 dias

30 dias

6 meses

12 meses

FLUXO DE CAIXA NO OVERVIEW

Criar uma visualização resumida mostrando:

Saldo atual

Entradas previstas

Saídas previstas

=

Saldo projetado

RECEITA POR CLIENTE

Criar ranking dos clientes que mais geram receita.

Mostrar:

cliente

receita

percentual da receita total

RECEITA POR SERVIÇO

Mostrar quanto cada serviço representa da receita.

Exemplo:

Gestão de Tráfego

Social Media

Landing Pages

Consultoria

Outros

LANÇAMENTOS

Criar página completa de lançamentos financeiros.

Adicionar botão:

Novo lançamento

Abrir modal ao clicar.

CAMPOS

tipo: entrada ou saída

descrição

valor

data de competência

data de vencimento

data de pagamento

categoria

cliente

conta financeira

forma de pagamento

centro de custo

recorrência

anexo

observações

COMPETÊNCIA X CAIXA

É obrigatório separar:

DATA DE COMPETÊNCIA

de

DATA DE PAGAMENTO.

A competência representa quando a receita/despesa pertence ao período.

O pagamento representa quando o dinheiro efetivamente entrou ou saiu.

Isso deve ser considerado nos cálculos financeiros.

TABELA

Criar tabela com:

data

descrição

tipo

categoria

cliente

valor

status

conta

ações

Criar filtros:

período

entrada

saída

categoria

cliente

conta

status

forma de pagamento

REGRAS

Quando um lançamento for criado:

atualizar Overview

atualizar totais

atualizar gráficos

atualizar fluxo de caixa quando aplicável

Quando um lançamento for editado ou excluído:

recalcular todos os indicadores relacionados.

Criar estados:

carregando

vazio

erro

sucesso

Adicionar confirmação antes de excluir.

Finalize esta etapa somente quando Overview e Lançamentos estiverem funcionais e conectados ao banco de dados.`}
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
