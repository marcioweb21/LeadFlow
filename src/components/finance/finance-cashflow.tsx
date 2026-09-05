import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid } from "@/components/finance/shared";
import { getCashFlow } from "@/lib/finance.functions";

export function FinanceCashFlow() {
  const [granularity, setGranularity] = useState<"day" | "week" | "month">("month");
  const fetchCashFlow = useServerFn(getCashFlow);
  const { data, isLoading } = useQuery({
    queryKey: ["finance-cashflow", granularity],
    queryFn: () => fetchCashFlow({ data: { granularity, months: 6 } }),
  });

  if (isLoading) return <LoadingGrid rows={4} />;

  const chart = (data?.real ?? []).map((r) => ({ ...r, tipo: "Realizado" }));
  const projection = (data?.projected ?? []).map((r) => ({ ...r, tipo: "Projetado" }));

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <section className="grid flex-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Saldo atual" value={formatCurrency(data?.currentBalance ?? 0)} />
          <StatCard label="Entradas previstas" value={formatCurrency(data?.upcomingIn ?? 0)} />
          <StatCard label="Saídas previstas" value={formatCurrency(data?.upcomingOut ?? 0)} />
          <StatCard label="Saldo projetado" value={formatCurrency(data?.projectedBalance ?? 0)} />
        </section>
        <Select value={granularity} onValueChange={(v) => setGranularity(v as "day" | "week" | "month")}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="day">Diário</SelectItem>
            <SelectItem value="week">Semanal</SelectItem>
            <SelectItem value="month">Mensal</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Fluxo realizado</p>
        {chart.length === 0 ? (
          <EmptyState title="Sem movimentações de caixa" description="Registre pagamentos para acompanhar o fluxo real." />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="period" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Legend />
                <Bar name="Entradas" dataKey="entradas" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                <Bar name="Saídas" dataKey="saidas" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
                <Line name="Saldo" type="monotone" dataKey="saldoFinal" stroke="hsl(var(--foreground))" dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Projeção (por vencimento)</p>
        {projection.length === 0 ? (
          <EmptyState title="Sem previsões" description="Cobranças e despesas futuras aparecem aqui." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Período</TableHead>
                  <TableHead className="text-right">Saldo inicial</TableHead>
                  <TableHead className="text-right">Entradas</TableHead>
                  <TableHead className="text-right">Saídas</TableHead>
                  <TableHead className="text-right">Saldo final</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projection.map((r) => (
                  <TableRow key={r.period}>
                    <TableCell className="font-medium">{r.period}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.saldoInicial)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.entradas)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.saidas)}</TableCell>
                    <TableCell className={`text-right ${r.saldoFinal < 0 ? "text-destructive" : ""}`}>
                      {formatCurrency(r.saldoFinal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
