import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listPlans, savePlan } from "@/lib/platform.functions";
import { AdminShell, formatCurrency } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/admin/plans")({
  head: () => ({
    meta: [
      { title: "Planos — Administração Lead Flow" },
      { name: "description", content: "Crie e edite os planos comerciais oferecidos aos clientes do Lead Flow." },
      { property: "og:title", content: "Planos — Administração Lead Flow" },
      { property: "og:description", content: "Preço, ciclo de cobrança e status dos planos do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPlans,
});

type Draft = {
  id?: string;
  name: string;
  description: string;
  price: string;
  billing_cycle: "monthly" | "quarterly" | "yearly";
  status: "active" | "archived";
};

const EMPTY: Draft = { name: "", description: "", price: "", billing_cycle: "monthly", status: "active" };

function AdminPlans() {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["platform-plans"], queryFn: () => listPlans() });

  const save = useMutation({
    mutationFn: () =>
      savePlan({
        data: {
          ...(draft!.id ? { id: draft!.id } : {}),
          name: draft!.name.trim(),
          description: draft!.description.trim() || undefined,
          price: Number(draft!.price || 0),
          billing_cycle: draft!.billing_cycle,
          status: draft!.status,
        },
      }),
    onSuccess: async () => {
      setDraft(null);
      await queryClient.invalidateQueries({ queryKey: ["platform-plans"] });
      toast.success("Plano salvo");
    },
    onError: (error: unknown) => toast.error(error instanceof Error ? error.message : "Falha ao salvar plano"),
  });

  return (
    <AdminShell
      title="Planos"
      subtitle="Definem o preço e o ciclo cobrado de cada workspace"
      actions={<Button onClick={() => setDraft({ ...EMPTY })}>Novo plano</Button>}
    >
      {isLoading ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : (data ?? []).length === 0 ? (
        <p className="text-sm text-slate-400">Nenhum plano cadastrado.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(data ?? []).map((plan) => (
            <div key={plan.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{plan.name}</p>
                  <p className="text-xs text-slate-400">{plan.description ?? "Sem descrição"}</p>
                </div>
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400">
                  {plan.status === "active" ? "Ativo" : "Arquivado"}
                </span>
              </div>
              <p className="mt-4 text-2xl font-semibold">{formatCurrency(plan.price)}</p>
              <p className="text-xs text-slate-500">{plan.billing_cycle}</p>
              <button
                className="mt-4 text-xs text-primary hover:underline"
                onClick={() =>
                  setDraft({
                    id: plan.id,
                    name: plan.name,
                    description: plan.description ?? "",
                    price: String(plan.price),
                    billing_cycle: plan.billing_cycle as Draft["billing_cycle"],
                    status: plan.status as Draft["status"],
                  })
                }
              >
                Editar
              </button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar plano" : "Novo plano"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Nome</Label>
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Descrição</Label>
                <Input
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Preço</Label>
                  <Input
                    type="number"
                    min={0}
                    value={draft.price}
                    onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Ciclo</Label>
                  <select
                    value={draft.billing_cycle}
                    onChange={(e) =>
                      setDraft({ ...draft, billing_cycle: e.target.value as Draft["billing_cycle"] })
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="monthly">Mensal</option>
                    <option value="quarterly">Trimestral</option>
                    <option value="yearly">Anual</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as Draft["status"] })}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="active">Ativo</option>
                  <option value="archived">Arquivado</option>
                </select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => save.mutate()}
              disabled={!draft || draft.name.trim().length < 2 || save.isPending}
            >
              {save.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
