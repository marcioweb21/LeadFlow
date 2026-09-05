import { useQuery } from "@tanstack/react-query";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid, StatusBadge, formatDate } from "@/components/finance/shared";
import { generateContractCharges, listReceivables } from "@/lib/finance.functions";

export function FinanceReceivables() {
  const qc = useQueryClient();
  const fetchReceivables = useServerFn(listReceivables);
  const generate = useServerFn(generateContractCharges);

  const { data, isLoading } = useQuery({
    queryKey: ["finance-receivables"],
    queryFn: () => fetchReceivables({ data: {} }),
  });

  const generateMutation = useMutation({
    mutationFn: () => generate({ data: { months: 3 } }),
    onSuccess: (result) => {
      toast.success(`${result.created} cobrança(s) gerada(s) a partir dos contratos ativos`);
      void qc.invalidateQueries({ queryKey: ["finance-receivables"] });
      void qc.invalidateQueries({ queryKey: ["finance-entries"] });
      void qc.invalidateQueries({ queryKey: ["finance-overview"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <LoadingGrid rows={6} />;
  const c = data?.cards;
  const rows = data?.rows.filter((r) => r.status !== "paid") ?? [];

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total a receber" value={formatCurrency(c?.total ?? 0)} />
        <StatCard label="Vence hoje" value={formatCurrency(c?.dueToday ?? 0)} />
        <StatCard label="Próximos 7 dias" value={formatCurrency(c?.next7 ?? 0)} />
        <StatCard label="Próximos 30 dias" value={formatCurrency(c?.next30 ?? 0)} />
        <StatCard label="Vencido" value={formatCurrency(c?.overdue ?? 0)} />
        <StatCard label="Recebido no mês" value={formatCurrency(c?.receivedMonth ?? 0)} />
      </section>

      <div className="flex justify-end">
        <Button variant="outline" disabled={generateMutation.isPending} onClick={() => generateMutation.mutate()}>
          Gerar cobranças dos contratos (3 meses)
        </Button>
      </div>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Cobranças em aberto</p>
        {rows.length === 0 ? (
          <EmptyState
            title="Nada a receber"
            description="Gere as cobranças dos contratos ativos ou cadastre receitas em Lançamentos."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead>Dias</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Responsável</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.client}</TableCell>
                    <TableCell className="text-muted-foreground">{r.description}</TableCell>
                    <TableCell>{formatDate(r.dueDate)}</TableCell>
                    <TableCell className={r.days < 0 ? "text-destructive" : ""}>{r.days}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.amount - r.paid)}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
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
