import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid, formatDate } from "@/components/finance/shared";
import { getChurnOverview } from "@/lib/finance.functions";

export function FinanceChurn() {
  const fetchChurn = useServerFn(getChurnOverview);
  const { data, isLoading } = useQuery({ queryKey: ["finance-churn"], queryFn: () => fetchChurn({}) });

  if (isLoading) return <LoadingGrid rows={4} />;
  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Clientes ativos" value={String(k?.activeClients ?? 0)} hint={`MRR ${formatCurrency(k?.activeMrr ?? 0)}`} />
        <StatCard label="Clientes perdidos" value={String(k?.lostClients ?? 0)} />
        <StatCard label="Churn" value={`${(k?.churnRate ?? 0).toFixed(1)}%`} />
        <StatCard label="MRR perdido" value={formatCurrency(k?.lostMrr ?? 0)} hint={`Duração média ${(k?.avgLifetimeMonths ?? 0).toFixed(1)} meses`} />
      </section>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Motivos de saída</p>
        {(data?.reasons.length ?? 0) === 0 ? (
          <EmptyState title="Sem churn registrado" description="Encerramentos de clientes com motivo aparecem aqui." />
        ) : (
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.reasons ?? []}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {(data?.rows.length ?? 0) > 0 && (
        <div className="card-soft p-5">
          <p className="mb-4 text-sm font-semibold">Clientes encerrados</p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Encerrado em</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead className="text-right">MRR perdido</TableHead>
                  <TableHead className="text-right">Receita total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.rows ?? []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell>{formatDate(r.endedAt)}</TableCell>
                    <TableCell className="text-muted-foreground">{r.reason}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.lostMrr)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.totalRevenue)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
