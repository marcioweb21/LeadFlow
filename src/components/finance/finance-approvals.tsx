import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { LoadingGrid, StatusBadge, formatDate } from "@/components/finance/shared";
import { listApprovals, setEntryStatus } from "@/lib/finance.functions";

export function FinanceApprovals() {
  const qc = useQueryClient();
  const fetchApprovals = useServerFn(listApprovals);
  const changeStatus = useServerFn(setEntryStatus);

  const { data, isLoading } = useQuery({ queryKey: ["finance-approvals"], queryFn: () => fetchApprovals({}) });

  const mutation = useMutation({
    mutationFn: (input: { id: string; status: "approved" | "cancelled" }) => changeStatus({ data: input }),
    onSuccess: () => {
      toast.success("Status atualizado");
      void qc.invalidateQueries({ queryKey: ["finance-approvals"] });
      void qc.invalidateQueries({ queryKey: ["finance-entries"] });
      void qc.invalidateQueries({ queryKey: ["finance-overview"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <LoadingGrid rows={3} />;

  const rows = data ?? [];
  const pending = rows.filter((r) => r.status === "pending" || r.status === "draft");

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Aguardando aprovação" value={String(pending.length)} />
        <StatCard label="Valor pendente" value={formatCurrency(pending.reduce((a, r) => a + r.amount, 0))} />
        <StatCard label="Aprovados" value={String(rows.filter((r) => r.status === "approved").length)} />
      </section>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">Central de aprovações</p>
        {rows.length === 0 ? (
          <EmptyState title="Nada para aprovar" description="Lançamentos criados como rascunho ou pendentes aparecem aqui." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Solicitante</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.description}</TableCell>
                    <TableCell className="text-muted-foreground">{r.supplier ?? "—"}</TableCell>
                    <TableCell>{formatDate(r.dueDate)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.amount)}</TableCell>
                    <TableCell className="text-muted-foreground">{r.requester}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {r.status === "pending" || r.status === "draft" ? (
                        <div className="flex justify-end gap-2">
                          <Button size="sm" onClick={() => mutation.mutate({ id: r.id, status: "approved" })}>
                            Aprovar
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => mutation.mutate({ id: r.id, status: "cancelled" })}>
                            Recusar
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {r.approvedAt ? `${r.approver} · ${formatDate(r.approvedAt)}` : "—"}
                        </span>
                      )}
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
