import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid, formatDate } from "@/components/finance/shared";
import { listDelinquency } from "@/lib/finance.functions";

const LEVEL_CLASS: Record<string, string> = {
  "ATENÇÃO": "bg-secondary text-secondary-foreground",
  RISCO: "bg-primary/10 text-primary",
  "CRÍTICO": "bg-destructive/10 text-destructive",
};

export function FinanceDelinquency() {
  const fetchDelinquency = useServerFn(listDelinquency);
  const { data, isLoading } = useQuery({ queryKey: ["finance-delinquency"], queryFn: () => fetchDelinquency({}) });

  if (isLoading) return <LoadingGrid rows={5} />;
  const k = data?.kpis;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total inadimplente" value={formatCurrency(k?.total ?? 0)} />
        <StatCard label="Cobranças vencidas" value={String(k?.count ?? 0)} />
        <StatCard label="Clientes" value={String(k?.clients ?? 0)} />
        <StatCard label="Maior dívida" value={formatCurrency(k?.biggest ?? 0)} />
        <StatCard label="Atraso médio" value={`${(k?.avgDays ?? 0).toFixed(0)} dias`} />
      </section>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Aging da inadimplência</p>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data?.buckets ?? []}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="bucket" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip formatter={(v: number) => formatCurrency(v)} />
              <Bar dataKey="value" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Cobranças vencidas</p>
        {(data?.rows.length ?? 0) === 0 ? (
          <EmptyState title="Nenhuma inadimplência" description="Todas as cobranças estão em dia." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Atraso</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Nível</TableHead>
                  <TableHead>Responsável</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.rows ?? []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.client}</TableCell>
                    <TableCell className="text-muted-foreground">{r.description}</TableCell>
                    <TableCell>{formatDate(r.dueDate)}</TableCell>
                    <TableCell>{r.daysLate} dias</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.amount)}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={`border-0 ${LEVEL_CLASS[r.level] ?? "bg-muted"}`}>
                        {r.level}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.owner}</TableCell>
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
