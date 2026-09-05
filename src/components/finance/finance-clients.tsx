import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid, StatusBadge, formatDate } from "@/components/finance/shared";
import { getClientFinance, listClientFinance } from "@/lib/finance.functions";

export function FinanceClients() {
  const [openClient, setOpenClient] = useState<string | null>(null);
  const fetchClients = useServerFn(listClientFinance);
  const fetchClient = useServerFn(getClientFinance);

  const { data, isLoading } = useQuery({ queryKey: ["finance-clients"], queryFn: () => fetchClients({}) });
  const detail = useQuery({
    queryKey: ["finance-client", openClient],
    queryFn: () => fetchClient({ data: { clientId: openClient! } }),
    enabled: openClient !== null,
  });

  if (isLoading) return <LoadingGrid rows={4} />;

  return (
    <div className="space-y-6">
      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Situação financeira por cliente</p>
        {(data?.length ?? 0) === 0 ? (
          <EmptyState title="Nenhum cliente" description="Cadastre clientes na área de Gestão para acompanhar o financeiro por conta." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="text-right">MRR</TableHead>
                  <TableHead className="text-right">Receita</TableHead>
                  <TableHead className="text-right">Recebido</TableHead>
                  <TableHead className="text-right">Em aberto</TableHead>
                  <TableHead className="text-right">Vencido</TableHead>
                  <TableHead>Situação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data ?? []).map((c) => (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => setOpenClient(c.id)}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right">{formatCurrency(c.mrr)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(c.revenue)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(c.received)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(c.open)}</TableCell>
                    <TableCell className="text-right text-destructive">{formatCurrency(c.overdue)}</TableCell>
                    <TableCell className="text-muted-foreground">{c.financialStatus}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <Sheet open={openClient !== null} onOpenChange={(open) => !open && setOpenClient(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{detail.data?.client.name ?? "Cliente"}</SheetTitle>
          </SheetHeader>
          {detail.isLoading || !detail.data ? (
            <LoadingGrid rows={4} />
          ) : (
            <div className="mt-6 space-y-6">
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard label="Receita total" value={formatCurrency(detail.data.kpis.revenue)} />
                <StatCard label="Recebido" value={formatCurrency(detail.data.kpis.received)} />
                <StatCard label="Em aberto" value={formatCurrency(detail.data.kpis.open)} />
                <StatCard label="Vencido" value={formatCurrency(detail.data.kpis.overdue)} />
                <StatCard label="Último pagamento" value={formatDate(detail.data.kpis.lastPayment)} />
                <StatCard label="Próximo vencimento" value={formatDate(detail.data.kpis.nextDue)} />
              </div>

              {detail.data.history.length > 0 && (
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={detail.data.history}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="month" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip formatter={(v: number) => formatCurrency(v)} />
                      <Area type="monotone" dataKey="value" stroke="hsl(var(--primary))" fill="hsl(var(--primary)/0.2)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div>
                <p className="mb-2 text-sm font-semibold">Lançamentos</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Descrição</TableHead>
                      <TableHead>Vencimento</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.data.entries.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell>{e.description}</TableCell>
                        <TableCell>{formatDate(e.due_date)}</TableCell>
                        <TableCell className="text-right">{formatCurrency(e.amount)}</TableCell>
                        <TableCell>
                          <StatusBadge status={e.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
