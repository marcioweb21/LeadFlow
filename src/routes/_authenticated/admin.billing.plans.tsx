import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTable, BillingTabs, money } from "@/components/admin/billing-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { INTERVAL_LABEL, deleteBillingPlan, listBillingPlans, saveBillingPlan } from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/plans")({
  head: () => ({
    meta: [
      { title: "Planos — Cobrança Lead Flow" },
      { name: "description", content: "Planos mensal, trimestral e anual do Lead Flow, com preço e periodicidade." },
      { property: "og:title", content: "Planos — Cobrança Lead Flow" },
      { property: "og:description", content: "Gestão dos planos comerciais do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingPlans,
});

type Draft = {
  id?: string;
  name: string;
  description: string;
  price: string;
  billing_interval: "month" | "quarter" | "year";
  active: boolean;
  display_order: string;
};

const EMPTY: Draft = { name: "", description: "", price: "", billing_interval: "month", active: true, display_order: "0" };

function BillingPlans() {
  const queryClient = useQueryClient();
  const save = useServerFn(saveBillingPlan);
  const remove = useServerFn(deleteBillingPlan);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [toDelete, setToDelete] = useState<{ id: string; name: string; subscriptions: number } | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["billing-plans"], queryFn: () => listBillingPlans() });

  const mutation = useMutation({
    mutationFn: (value: Draft) =>
      save({
        data: {
          id: value.id,
          name: value.name,
          description: value.description,
          price: Number(value.price.replace(",", ".")) || 0,
          billing_interval: value.billing_interval,
          active: value.active,
          display_order: Number(value.display_order) || 0,
        } as never,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
      toast.success("Plano salvo");
      setDraft(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deletion = useMutation({
    mutationFn: (id: string) => remove({ data: { id } as never }),
    onSuccess: (result: any) => {
      queryClient.invalidateQueries({ queryKey: ["billing-plans"] });
      toast.success(
        result?.archived
          ? "Plano arquivado. As assinaturas já existentes continuam ativas."
          : "Plano excluído",
      );
      setToDelete(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });


  return (
    <AdminShell
      title="Planos"
      subtitle="Preço, periodicidade e disponibilidade"
      actions={<Button onClick={() => setDraft(EMPTY)}>Novo plano</Button>}
    >
      <BillingTabs />

      {isLoading ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : (data?.rows.length ?? 0) === 0 ? (
        <BillingEmpty message="Nenhum plano cadastrado." />
      ) : (
        <BillingTable head={["Ordem", "Plano", "Preço", "Periodicidade", "Assinaturas", "Situação", ""]}>
          {data!.rows.map((plan: any) => (
            <tr key={plan.id} className="hover:bg-white/5">
              <td className="px-4 py-3 text-slate-400">{plan.display_order}</td>
              <td className="px-4 py-3">
                <p className="font-medium">{plan.name}</p>
                {plan.description && <p className="text-xs text-slate-400">{plan.description}</p>}
              </td>
              <td className="px-4 py-3">{money(plan.price)}</td>
              <td className="px-4 py-3 text-slate-400">{INTERVAL_LABEL[plan.billing_interval] ?? "—"}</td>
              <td className="px-4 py-3 text-slate-400">{plan.subscriptions}</td>
              <td className="px-4 py-3">{plan.active ? "Disponível" : "Fora de venda"}</td>
              <td className="px-4 py-3 text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setDraft({
                      id: plan.id,
                      name: plan.name,
                      description: plan.description ?? "",
                      price: String(plan.price ?? ""),
                      billing_interval: plan.billing_interval ?? "month",
                      active: Boolean(plan.active),
                      display_order: String(plan.display_order ?? 0),
                    })
                  }
                >
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  onClick={() =>
                    setToDelete({ id: plan.id, name: plan.name, subscriptions: Number(plan.subscriptions ?? 0) })
                  }
                >
                  Excluir
                </Button>
              </td>
            </tr>
          ))}
        </BillingTable>
      )}

      <Dialog open={Boolean(draft)} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar plano" : "Novo plano"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Nome</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Descrição</Label>
                <Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Preço (R$)</Label>
                  <Input value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Periodicidade</Label>
                  <select
                    value={draft.billing_interval}
                    onChange={(e) => setDraft({ ...draft, billing_interval: e.target.value as Draft["billing_interval"] })}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="month">Mensal</option>
                    <option value="quarter">Trimestral</option>
                    <option value="year">Anual</option>
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Ordem de exibição</Label>
                  <Input
                    value={draft.display_order}
                    onChange={(e) => setDraft({ ...draft, display_order: e.target.value })}
                  />
                </div>
                <label className="flex items-center justify-between gap-3 rounded-md bg-muted/50 px-3 py-2 text-sm">
                  <span className="text-muted-foreground">Disponível para venda</span>
                  <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                Planos com assinaturas vinculadas são arquivados ao excluir: quem já contratou continua ativo.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button disabled={mutation.isPending} onClick={() => draft && mutation.mutate(draft)}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(toDelete)} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir plano</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {toDelete && toDelete.subscriptions > 0
              ? `“${toDelete.name}” tem ${toDelete.subscriptions} assinatura(s). Ele sai da lista de venda e é arquivado — nenhuma conta já cadastrada é desativada.`
              : `“${toDelete?.name}” será removido definitivamente.`}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={deletion.isPending}
              onClick={() => toDelete && deletion.mutate(toDelete.id)}
            >
              {deletion.isPending ? "Excluindo…" : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
