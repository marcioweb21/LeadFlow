import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, formatCurrency } from "@/components/ui-bits";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, formatDate, monthInputRange } from "@/components/finance/shared";
import {
  deleteEntry,
  duplicateEntry,
  listEntries,
  registerPayment,
  setEntryStatus,
  upsertEntry,
} from "@/lib/finance.functions";

type EntryType = "income" | "expense";

const emptyForm = (type: EntryType) => ({
  id: undefined as string | undefined,
  type,
  description: "",
  supplier: "",
  amount: "",
  client_id: "",
  contract_id: "",
  service_id: "",
  category_id: "",
  cost_center_id: "",
  competence_date: new Date().toISOString().slice(0, 10),
  due_date: new Date().toISOString().slice(0, 10),
  status: "pending",
  payment_method: "",
  notes: "",
  is_recurring: false,
  recurrence: "",
});

export function FinanceEntries({ fixedType, title }: { fixedType?: EntryType; title: string }) {
  const range = monthInputRange();
  const [filters, setFilters] = useState({ from: range.from, to: range.to, status: "", search: "", page: 1 });
  const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [payFor, setPayFor] = useState<{ id: string; remaining: number } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState("");

  const qc = useQueryClient();
  const fetchEntries = useServerFn(listEntries);
  const save = useServerFn(upsertEntry);
  const pay = useServerFn(registerPayment);
  const changeStatus = useServerFn(setEntryStatus);
  const remove = useServerFn(deleteEntry);
  const duplicate = useServerFn(duplicateEntry);

  const query = useQuery({
    queryKey: ["finance-entries", fixedType, filters],
    queryFn: () =>
      fetchEntries({
        data: {
          from: filters.from,
          to: filters.to,
          status: filters.status || undefined,
          search: filters.search || undefined,
          type: fixedType,
          page: filters.page,
          pageSize: 25,
        },
      }),
  });

  const refs = query.data?.refs;
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["finance-entries"] });
    void qc.invalidateQueries({ queryKey: ["finance-overview"] });
    void qc.invalidateQueries({ queryKey: ["finance-receivables"] });
    void qc.invalidateQueries({ queryKey: ["finance-cashflow"] });
  };

  const saveMutation = useMutation({
    mutationFn: async (values: ReturnType<typeof emptyForm>) =>
      save({
        data: {
          id: values.id,
          type: values.type,
          description: values.description,
          supplier: values.supplier || undefined,
          amount: Number(values.amount),
          client_id: values.client_id || null,
          contract_id: values.contract_id || null,
          service_id: values.service_id || null,
          category_id: values.category_id || null,
          cost_center_id: values.cost_center_id || null,
          competence_date: values.competence_date,
          due_date: values.due_date,
          status: values.status as "draft" | "pending" | "approved" | "paid" | "overdue" | "cancelled",
          payment_method: values.payment_method || undefined,
          notes: values.notes || undefined,
          is_recurring: values.is_recurring,
          recurrence: values.recurrence || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("Lançamento salvo");
      setForm(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const payMutation = useMutation({
    mutationFn: async () =>
      pay({
        data: {
          entryId: payFor!.id,
          amount: Number(payAmount),
          interest: 0,
          fine: 0,
          discount: 0,
          paidAt: payDate,
          method: payMethod || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("Pagamento registrado");
      setPayFor(null);
      setPayAmount("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = query.data?.rows ?? [];
  const totals = useMemo(
    () => ({
      total: rows.reduce((a, r) => a + r.amount, 0),
      paid: rows.reduce((a, r) => a + (r.paid_amount ?? 0), 0),
    }),
    [rows],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          De
          <Input type="date" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))} className="mt-1 w-40" />
        </label>
        <label className="text-xs text-muted-foreground">
          Até
          <Input type="date" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))} className="mt-1 w-40" />
        </label>
        <Input
          placeholder="Buscar descrição"
          value={filters.search}
          onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value, page: 1 }))}
          className="w-56"
        />
        <Select value={filters.status || "all"} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === "all" ? "" : v, page: 1 }))}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {["draft", "pending", "approved", "paid", "partial", "overdue", "cancelled"].map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button className="ml-auto gap-2" onClick={() => setForm(emptyForm(fixedType ?? "income"))}>
          <Plus className="h-4 w-4" /> Novo lançamento
        </Button>
      </div>

      <div className="card-soft p-5">
        <p className="mb-4 text-sm font-semibold">
          {title} · {rows.length} de {query.data?.total ?? 0} · Total {formatCurrency(totals.total)} · Pago {formatCurrency(totals.paid)}
        </p>
        {query.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={`row-${i}`} className="h-10 w-full" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState title="Nenhum lançamento" description="Ajuste os filtros ou crie um novo lançamento." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Cliente / Fornecedor</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.description}</TableCell>
                    <TableCell className="text-muted-foreground">{r.clientName ?? r.supplier ?? "—"}</TableCell>
                    <TableCell>{formatDate(r.competence_date)}</TableCell>
                    <TableCell>{formatDate(r.due_date)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(r.amount)}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Registrar pagamento"
                          onClick={() => {
                            setPayFor({ id: r.id, remaining: r.amount - (r.paid_amount ?? 0) });
                            setPayAmount(String(r.amount - (r.paid_amount ?? 0)));
                          }}
                        >
                          <Wallet className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Duplicar"
                          onClick={() => duplicate({ data: { id: r.id } }).then(invalidate)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Cancelar"
                          onClick={() => changeStatus({ data: { id: r.id, status: "cancelled" } }).then(invalidate)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setForm({
                              ...emptyForm(r.type as EntryType),
                              id: r.id,
                              description: r.description,
                              supplier: r.supplier ?? "",
                              amount: String(r.amount),
                              client_id: r.client_id ?? "",
                              contract_id: r.contract_id ?? "",
                              service_id: r.service_id ?? "",
                              category_id: r.category_id ?? "",
                              cost_center_id: r.cost_center_id ?? "",
                              competence_date: r.competence_date,
                              due_date: r.due_date,
                              status: r.status,
                              payment_method: r.payment_method ?? "",
                              notes: r.notes ?? "",
                            })
                          }
                        >
                          Editar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={filters.page === 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={(query.data?.total ?? 0) <= filters.page * 25}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Próxima
          </Button>
        </div>
      </div>

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Descrição</Label>
                <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div>
                <Label>Tipo</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as EntryType })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Receita</SelectItem>
                    <SelectItem value="expense">Despesa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor</Label>
                <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <Label>Competência</Label>
                <Input type="date" value={form.competence_date} onChange={(e) => setForm({ ...form, competence_date: e.target.value })} />
              </div>
              <div>
                <Label>Vencimento</Label>
                <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
              </div>
              <div>
                <Label>Cliente</Label>
                <Select value={form.client_id || "none"} onValueChange={(v) => setForm({ ...form, client_id: v === "none" ? "" : v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sem cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem cliente</SelectItem>
                    {(refs?.clients ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Categoria</Label>
                <Select value={form.category_id || "none"} onValueChange={(v) => setForm({ ...form, category_id: v === "none" ? "" : v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sem categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem categoria</SelectItem>
                    {(refs?.categories ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Centro de custo</Label>
                <Select value={form.cost_center_id || "none"} onValueChange={(v) => setForm({ ...form, cost_center_id: v === "none" ? "" : v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sem centro de custo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem centro de custo</SelectItem>
                    {(refs?.costCenters ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["draft", "pending", "approved", "cancelled"].map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <Label>Observações</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button
              disabled={!form?.description || !form?.amount || saveMutation.isPending}
              onClick={() => form && saveMutation.mutate(form)}
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={payFor !== null} onOpenChange={(open) => !open && setPayFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Registrar pagamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Valor recebido</Label>
              <Input type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
              <p className="mt-1 text-xs text-muted-foreground">Saldo em aberto: {formatCurrency(payFor?.remaining ?? 0)}</p>
            </div>
            <div>
              <Label>Data do pagamento</Label>
              <Input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
            </div>
            <div>
              <Label>Forma de pagamento</Label>
              <Select value={payMethod || "none"} onValueChange={(v) => setPayMethod(v === "none" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não informar</SelectItem>
                  {(refs?.methods ?? []).map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayFor(null)}>
              Cancelar
            </Button>
            <Button disabled={!payAmount || payMutation.isPending} onClick={() => payMutation.mutate()}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
