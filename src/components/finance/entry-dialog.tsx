import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { listFinanceMeta, saveFinanceEntry } from "@/lib/finance.functions";

export type EntryDraft = {
  id?: string;
  type?: "income" | "expense";
  description?: string;
  amount?: number;
  clientId?: string | null;
  projectId?: string | null;
  categoryId?: string | null;
  competenceDate?: string;
  dueDate?: string | null;
  status?: "awaiting_approval" | "pending" | "paid" | "cancelled";
  isRecurring?: boolean;
  recurrence?: string | null;
  notes?: string | null;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export function EntryDialog({
  open,
  onOpenChange,
  draft,
  defaultType = "income",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  draft?: EntryDraft | null;
  defaultType?: "income" | "expense";
}) {
  const queryClient = useQueryClient();
  const fetchMeta = useServerFn(listFinanceMeta);
  const save = useServerFn(saveFinanceEntry);
  const meta = useQuery({ queryKey: ["finance-meta"], queryFn: () => fetchMeta({}), staleTime: 300_000, enabled: open });

  const [form, setForm] = useState<EntryDraft>({});
  useEffect(() => {
    if (!open) return;
    setForm({
      type: defaultType,
      status: "pending",
      competenceDate: todayIso(),
      dueDate: todayIso(),
      amount: 0,
      isRecurring: false,
      ...(draft ?? {}),
    });
  }, [open, draft, defaultType]);

  const mutation = useMutation({
    mutationFn: (payload: any) => save({ data: payload }),
    onSuccess: () => {
      toast.success(form.id ? "Lançamento atualizado" : "Lançamento criado");
      queryClient.invalidateQueries({ queryKey: ["finance-module"] });
      queryClient.invalidateQueries({ queryKey: ["business-overview"] });
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e?.message ?? "Não foi possível salvar"),
  });

  const set = (patch: Partial<EntryDraft>) => setForm((f) => ({ ...f, ...patch }));
  const categories = (meta.data?.categories ?? []).filter((c: any) => c.kind === (form.type ?? "income"));

  const submit = () => {
    if (!form.description || form.description.trim().length < 2) {
      toast.error("Informe uma descrição");
      return;
    }
    if (!form.amount || form.amount <= 0) {
      toast.error("Informe um valor maior que zero");
      return;
    }
    mutation.mutate({
      ...(form.id ? { id: form.id } : {}),
      type: form.type ?? "income",
      description: form.description.trim(),
      amount: Number(form.amount),
      clientId: form.clientId || null,
      projectId: form.projectId || null,
      categoryId: form.categoryId || null,
      competenceDate: form.competenceDate ?? todayIso(),
      dueDate: form.dueDate || null,
      status: form.status ?? "pending",
      isRecurring: !!form.isRecurring,
      recurrence: form.isRecurring ? (form.recurrence ?? "monthly") : null,
      notes: form.notes || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex gap-1 rounded-lg border border-border p-1 text-xs">
            {(["income", "expense"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => set({ type: t, categoryId: null })}
                className={`flex-1 rounded-md px-2 py-1.5 font-medium ${form.type === t ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                {t === "income" ? "Receita" : "Despesa"}
              </button>
            ))}
          </div>

          <div>
            <Label htmlFor="desc">Descrição</Label>
            <Input id="desc" value={form.description ?? ""} onChange={(e) => set({ description: e.target.value })} placeholder="Mensalidade — Cliente X" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="amount">Valor (R$)</Label>
              <Input id="amount" type="number" min="0" step="0.01" value={form.amount ?? 0} onChange={(e) => set({ amount: Number(e.target.value) })} />
            </div>
            <div>
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={form.status ?? "pending"}
                onChange={(e) => set({ status: e.target.value as NonNullable<EntryDraft["status"]> })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="pending">Pendente</option>
                <option value="paid">Pago</option>
                <option value="awaiting_approval">Aguardando aprovação</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="competence">Competência</Label>
              <Input id="competence" type="date" value={form.competenceDate ?? todayIso()} onChange={(e) => set({ competenceDate: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="due">Vencimento</Label>
              <Input id="due" type="date" value={form.dueDate ?? ""} onChange={(e) => set({ dueDate: e.target.value })} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="client">Cliente</Label>
              <select
                id="client"
                value={form.clientId ?? ""}
                onChange={(e) => set({ clientId: e.target.value || null })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Sem cliente</option>
                {(meta.data?.clients ?? []).map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="category">Categoria</Label>
              <select
                id="category"
                value={form.categoryId ?? ""}
                onChange={(e) => set({ categoryId: e.target.value || null })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Sem categoria</option>
                {categories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <div>
              <p className="text-sm font-medium">Lançamento recorrente</p>
              <p className="text-xs text-muted-foreground">Marque para contar como receita/despesa fixa.</p>
            </div>
            <Switch checked={!!form.isRecurring} onCheckedChange={(v) => set({ isRecurring: v, recurrence: v ? "monthly" : null })} />
          </div>

          {form.isRecurring ? (
            <div>
              <Label htmlFor="rec">Periodicidade</Label>
              <select
                id="rec"
                value={form.recurrence ?? "monthly"}
                onChange={(e) => set({ recurrence: e.target.value })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="monthly">Mensal</option>
                <option value="quarterly">Trimestral</option>
                <option value="semiannual">Semestral</option>
                <option value="yearly">Anual</option>
              </select>
            </div>
          ) : null}

          <div>
            <Label htmlFor="notes">Observações</Label>
            <Textarea id="notes" rows={2} value={form.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
