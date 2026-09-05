import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/app-shell";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { getBusinessOverview } from "@/lib/management.functions";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/gestao")({
  head: () => ({
    meta: [
      { title: "Visão do Negócio — LeadFlow" },
      {
        name: "description",
        content: "Receita, MRR, lucro, churn, LTV e receita em risco da agência em um único painel executivo.",
      },
      { property: "og:title", content: "Visão do Negócio" },
      { property: "og:description", content: "Painel executivo com receita, MRR, lucro, churn e clientes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BusinessOverviewPage,
});

const pct = (v: number) => `${v.toFixed(1)}%`;

function BusinessOverviewPage() {
  const fetchOverview = useServerFn(getBusinessOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["business-overview"],
    queryFn: () => fetchOverview({ data: {} }),
  });

  const k = data?.kpis;

  return (
    <AppShell title="Visão do Negócio" subtitle="Resultado consolidado do workspace no mês corrente.">
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data?.hasData ? (
        <EmptyState
          title="Sem dados empresariais ainda"
          description="Cadastre clientes, contratos e lançamentos financeiros para ver receita, lucro e churn reais aqui."
        />
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Receita do período" value={formatCurrency(k?.revenue ?? 0)} />
            <StatCard label="MRR" value={formatCurrency(k?.mrr ?? 0)} hint={`ARR ${formatCurrency(k?.arr ?? 0)}`} />
            <StatCard label="Lucro" value={formatCurrency(k?.profit ?? 0)} hint={`Margem ${pct(k?.margin ?? 0)}`} />
            <StatCard label="Receita em risco" value={formatCurrency(k?.revenueAtRisk ?? 0)} />
            <StatCard label="Clientes ativos" value={String(k?.activeClients ?? 0)} hint={`${k?.newClients ?? 0} novos`} />
            <StatCard label="Churn" value={pct(k?.churnRate ?? 0)} hint={`${k?.lostClients ?? 0} perdidos`} />
            <StatCard label="Ticket médio" value={formatCurrency(k?.ticket ?? 0)} />
            <StatCard label="LTV / CAC" value={`${formatCurrency(k?.ltv ?? 0)} / ${formatCurrency(k?.cac ?? 0)}`} />
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Receita x Despesa x Lucro</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Legend />
                    <Area name="Receita" type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary)/0.2)" />
                    <Area name="Despesa" type="monotone" dataKey="expense" stroke="hsl(var(--destructive))" fill="hsl(var(--destructive)/0.15)" />
                    <Area name="Lucro" type="monotone" dataKey="profit" stroke="hsl(var(--muted-foreground))" fill="transparent" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Clientes novos x perdidos</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.clientsSeries}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar name="Novos" dataKey="novos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar name="Perdidos" dataKey="perdidos" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <RankingCard title="Receita por serviço" rows={data.revenueByService} />
            <RankingCard title="Receita por cliente" rows={data.revenueByClient} />
          </section>
        </div>
      )}
    </AppShell>
  );
}

function RankingCard({ title, rows }: { title: string; rows: { name: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="card-soft space-y-3 p-5">
      <p className="text-sm font-semibold">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma receita registrada no período.</p>
      ) : (
        rows.map((r) => (
          <div key={r.name} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="truncate">{r.name}</span>
              <span className="font-medium">{formatCurrency(r.value)}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted">
              <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(r.value / max) * 100}%` }} />
            </div>
          </div>
        ))
      )}
    </div>
  );
}
