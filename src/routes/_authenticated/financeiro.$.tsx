import { createFileRoute, useParams } from "@tanstack/react-router";
import { ModulePlaceholder } from "@/components/module-placeholder";

const TITLES: Record<string, string> = {
  overview: "Overview",
  aprovacoes: "Aprovações",
  lancamentos: "Lançamentos",
  "a-receber": "A Receber",
  inadimplencia: "Inadimplência",
  "fluxo-de-caixa": "Fluxo de Caixa",
  despesas: "Despesas",
  clientes: "Clientes",
  churn: "Churn",
  timeline: "Timeline",
};

export const Route = createFileRoute("/_authenticated/financeiro/$")({
  head: () => ({
    meta: [
      { title: "Financeiro — LeadFlow" },
      { name: "description", content: "Módulo financeiro da agência no LeadFlow." },
      { property: "og:title", content: "Financeiro — LeadFlow" },
      { property: "og:description", content: "Módulo financeiro da agência no LeadFlow." },
    ],
  }),
  component: FinanceiroPage,
});

function FinanceiroPage() {
  const params = useParams({ from: "/_authenticated/financeiro/$" });
  const slug = (params._splat ?? "overview").split("/")[0] ?? "overview";
  return <ModulePlaceholder title={TITLES[slug] ?? "Financeiro"} subtitle="Financeiro" />;
}
