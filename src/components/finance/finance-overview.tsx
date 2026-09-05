import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { Input } from "@/components/ui/input";
import { Delta, LoadingGrid, formatDate, monthInputRange } from "@/components/finance/shared";
import { getFinanceOverview } from "@/lib/finance.functions";

const PIE_COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "hsl(var(--muted-foreground))", "hsl(var(--destructive))", "hsl(var(--accent))"];

export function FinanceOverview() {
  const initial = monthInputRange();
  const [range, setRange] = useState(initial);
  const fetchOverview = useServerFn(getFinanceOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["finance-overview", range.from, range.to],
    queryFn: () => fetchOverview({ data: { from: range.from, to: range.to } }),
  });

  if (isLoading) return <LoadingGrid rows={8} />;
  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          De
          <Input
            type="date"
            value={range.from}
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
            className="mt-1 w-40"
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Até
          <Input
            type="date"
            value={range.to}
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
            className="mt-1 w-40"
          />
        </label>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Receita prevista" value={formatCurrency(k?.forecast ?? 0)} />
        <StatCard label="Receita recebida" value={formatCurrency(k?.received ?? 0)} />
        <StatCard label="A receber" value={formatCurrency(k?.open ?? 0)} />
        <StatCard label="Inadimplência" value={formatCurrency(k?.overdue ?? 0)} />
        <StatCard label="Despesas" value={formatCurrency(k?.expenses ?? 0)} hint={`Pagas ${formatCurrency(k?.expensePaid ?? 0)}`} />
        <StatCard label="Saldo em caixa" value={formatCurrency(k?.cashBalance ?? 0)} />
        <StatCard label="Resultado" value={formatCurrency(k?.result ?? 0)} hint={`Margem ${(k?.margin ?? 0).toFixed(1)}%`} />
        <StatCard label="Período" value={`${formatDate(data?.period.start)} → ${formatDate(data?.period.end)}`} />
      </section>

      <div className="flex flex-wrap gap-4">
        <Delta value={k?.deltas.received} />
      </div>

      {!data?.hasData ? (
        <EmptyState
          title="Nenhum lançamento no período"
          description="Cadastre receitas e despesas em Lançamentos ou gere cobranças a partir dos contratos ativos."
        />
      ) : (
        <>
          <section className="grid gap-6 xl:grid-cols-2">
            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Previsto x Recebido x Despesa</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Legend />
                    <Area name="Previsto" type="monotone" dataKey="previsto" stroke="hsl(var(--muted-foreground))" fill="transparent" />
                    <Area name="Recebido" type="monotone" dataKey="recebido" stroke="hsl(var(--primary))" fill="hsl(var(--primary)/0.2)" />
                    <Area name="Despesa" type="monotone" dataKey="despesa" stroke="hsl(var(--destructive))" fill="hsl(var(--destructive)/0.15)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Despesas por categoria</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Pie data={data.expensesByCategory} dataKey="value" nameKey="name" outerRadius={90} label>
                      {data.expensesByCategory.map((entry, i) => (
                        <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Receita por serviço</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.revenueByService}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis fontSize={11} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Maiores inadimplências</p>
              {data.overdueRows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma cobrança vencida no período.</p>
              ) : (
                <ul className="space-y-2">
                  {data.overdueRows.map((row) => (
                    <li key={row.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
                      <span>{row.client}</span>
                      <span className="text-destructive">
                        {formatCurrency(row.amount)} · venc. {formatDate(row.dueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
