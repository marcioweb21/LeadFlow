import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { getForecast } from "@/lib/intelligence.functions";
import { Skeleton } from "@/components/ui/skeleton";

/** Previsão de receita e de caixa. Todos os números são estimativas declaradas. */
export function FinanceForecast() {
  const fetchForecast = useServerFn(getForecast);
  const { data, isLoading } = useQuery({ queryKey: ["forecast"], queryFn: () => fetchForecast() });

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (!data) return <EmptyState title="Sem dados para projetar" />;

  const hasData = data.revenue.some((r) => r.contracted > 0 || r.recurringProjection > 0);

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground">
        Valores projetados a partir de cobranças lançadas, contratos recorrentes ativos e do histórico de recebimento
        {data.collectionRate === null ? "" : ` (${data.collectionRate.toFixed(1)}% das receitas dos últimos 6 meses foram pagas)`}.
        São estimativas, não garantias.
      </p>

      {!hasData ? (
        <EmptyState
          title="Sem cobranças ou contratos futuros"
          description="Gere cobranças a partir dos contratos ou lance receitas com vencimento futuro para ver a projeção."
        />
      ) : (
        <>
          <section className="card-soft overflow-x-auto p-0">
            <p className="border-b border-border px-4 py-3 text-sm font-semibold">Previsão de receita</p>
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Horizonte</th>
                  <th className="px-4 py-3 text-right">Contratada</th>
                  <th className="px-4 py-3 text-right">Recorrência projetada</th>
                  <th className="px-4 py-3 text-right">Provável</th>
                  <th className="px-4 py-3 text-right">Em risco</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.revenue.map((r) => (
                  <tr key={r.days}>
                    <td className="px-4 py-3">Próximos {r.days} dias</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(r.contracted)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(r.recurringProjection)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {r.probable === null ? "Dados insuficientes" : formatCurrency(r.probable)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-destructive">{formatCurrency(r.atRisk)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Caixa atual" value={formatCurrency(data.currentCash)} />
            <StatCard
              label="Primeiro mês negativo projetado"
              value={data.warnings.firstNegativeMonth ?? "Nenhum"}
            />
            <StatCard
              label="Menor saldo projetado"
              value={data.warnings.lowestProjected ? formatCurrency(data.warnings.lowestProjected.projected) : "—"}
              hint={data.warnings.lowestProjected?.month ?? ""}
            />
          </section>

          <section className="card-soft p-5">
            <p className="mb-4 text-sm font-semibold">Projeção de caixa (12 meses)</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.curve}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Area
                    name="Saldo projetado"
                    type="monotone"
                    dataKey="projected"
                    stroke="hsl(var(--primary))"
                    fill="hsl(var(--primary)/0.2)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="card-soft overflow-x-auto p-0">
            <p className="border-b border-border px-4 py-3 text-sm font-semibold">Previsão de caixa por horizonte</p>
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Horizonte</th>
                  <th className="px-4 py-3 text-right">Entradas estimadas</th>
                  <th className="px-4 py-3 text-right">Saídas previstas</th>
                  <th className="px-4 py-3 text-right">Saldo projetado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.cash.map((c) => (
                  <tr key={c.days}>
                    <td className="px-4 py-3">{c.days} dias</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.inflow)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.outflow)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.projected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
