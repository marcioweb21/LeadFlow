import type { ReactElement } from "react";
import { createFileRoute, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { FinanceOverview } from "@/components/finance/finance-overview";
import { FinanceEntries } from "@/components/finance/finance-entries";
import { FinanceReceivables } from "@/components/finance/finance-receivables";
import { FinanceDelinquency } from "@/components/finance/finance-delinquency";
import { FinanceCashFlow } from "@/components/finance/finance-cashflow";
import { FinanceClients } from "@/components/finance/finance-clients";
import { FinanceApprovals } from "@/components/finance/finance-approvals";
import { FinanceChurn } from "@/components/finance/finance-churn";
import { FinanceTimeline } from "@/components/finance/finance-timeline";
import { FinanceProfitability } from "@/components/finance/finance-profitability";
import { FinanceForecast } from "@/components/finance/finance-forecast";
import { FinanceGoals } from "@/components/finance/finance-goals";
import { FinanceIntelligence } from "@/components/finance/finance-intelligence";

const SECTIONS: Record<string, { title: string; subtitle: string; render: () => ReactElement }> = {
  overview: {
    title: "Overview Financeiro",
    subtitle: "Receita, despesas, caixa e resultado do período.",
    render: () => <FinanceOverview />,
  },
  aprovacoes: {
    title: "Aprovações",
    subtitle: "Lançamentos aguardando liberação financeira.",
    render: () => <FinanceApprovals />,
  },
  lancamentos: {
    title: "Lançamentos",
    subtitle: "Receitas e despesas por competência e vencimento.",
    render: () => <FinanceEntries title="Lançamentos" />,
  },
  "a-receber": {
    title: "A Receber",
    subtitle: "Cobranças em aberto e geradas a partir dos contratos.",
    render: () => <FinanceReceivables />,
  },
  inadimplencia: {
    title: "Inadimplência",
    subtitle: "Aging, valores vencidos e responsáveis pela cobrança.",
    render: () => <FinanceDelinquency />,
  },
  "fluxo-de-caixa": {
    title: "Fluxo de Caixa",
    subtitle: "Entradas e saídas realizadas e projeção por vencimento.",
    render: () => <FinanceCashFlow />,
  },
  despesas: {
    title: "Despesas",
    subtitle: "Custos por categoria, centro de custo e fornecedor.",
    render: () => <FinanceEntries fixedType="expense" title="Despesas" />,
  },
  clientes: {
    title: "Financeiro por Cliente",
    subtitle: "Receita, recebimentos e pendências de cada conta.",
    render: () => <FinanceClients />,
  },
  churn: {
    title: "Churn",
    subtitle: "Perda de clientes, MRR perdido e motivos de saída.",
    render: () => <FinanceChurn />,
  },
  rentabilidade: {
    title: "Rentabilidade",
    subtitle: "Margem por cliente e por serviço com base em receitas e custos reais.",
    render: () => <FinanceProfitability />,
  },
  previsao: {
    title: "Previsão",
    subtitle: "Projeção estimada de receita e de caixa para os próximos meses.",
    render: () => <FinanceForecast />,
  },
  metas: {
    title: "Metas",
    subtitle: "Metas de receita, MRR, lucro, margem e novos clientes por mês.",
    render: () => <FinanceGoals />,
  },
  inteligencia: {
    title: "Inteligência",
    subtitle: "Limites, categorias do CAC, custos diretos e regras de alerta.",
    render: () => <FinanceIntelligence />,
  },
  timeline: {
    title: "Timeline",
    subtitle: "Histórico auditável das movimentações do workspace.",
    render: () => <FinanceTimeline />,
  },
};

export const Route = createFileRoute("/_authenticated/financeiro/$")({
  head: () => ({
    meta: [
      { title: "Financeiro — LeadFlow" },
      { name: "description", content: "Gestão financeira da agência: receitas, despesas, caixa, inadimplência e churn." },
      { property: "og:title", content: "Financeiro — LeadFlow" },
      { property: "og:description", content: "Receitas, despesas, fluxo de caixa, inadimplência e churn em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinanceiroPage,
});

function FinanceiroPage() {
  const params = useParams({ from: "/_authenticated/financeiro/$" });
  const slug = (params._splat ?? "overview").split("/")[0] || "overview";
  const section = SECTIONS[slug] ?? SECTIONS["overview"]!;

  return (
    <AppShell title={section.title} subtitle={section.subtitle}>
      {section.render()}
    </AppShell>
  );
}
