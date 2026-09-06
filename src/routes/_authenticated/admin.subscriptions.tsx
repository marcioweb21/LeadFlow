import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { listPlans, listPlatformClients, saveSubscription } from "@/lib/platform.functions";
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

export const Route = createFileRoute("/_authenticated/admin/subscriptions")({
  head: () => ({
    meta: [
      { title: "Assinaturas — Administração Lead Flow" },
      { name: "description", content: "Controle o plano, o status e o período de cobrança da assinatura de cada workspace." },
      { property: "og:title", content: "Assinaturas — Administração Lead Flow" },
      { property: "og:description", content: "Plano, status e período de cobrança por workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminSubscriptions,
});

const STATUSES = ["trial", "active", "past_due", "suspended", "canceled"] as const;
const CYCLES = ["monthly", "quarterly", "yearly"] as const;

function AdminSubscriptions() {
  const queryClient = useQueryClient();
  const clients = useQuery({ queryKey: ["platform-clients"], queryFn: () => listPlatformClients() });
  const plans = useQuery({ queryKey: ["platform-plans"], queryFn: () => listPlans() });

  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("trial");
  const [cycle, setCycle] = useState<(typeof CYCLES)[number]>("monthly");
  const [planId, setPlanId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [periodEnd, setPeriodEnd] = useState<string>("");

  const save = useMutation({
    mutationFn: () =>
      saveSubscription({
        data: {
          organizationId: editing!.id,
          planId: planId || null,
          status,
          billingCycle: cycle,
          amount: amount === "" ? null : Number(amount),
          currentPeriodEnd: periodEnd || null,
        },
      }),
    onSuccess: async () => {
      setEditing(null);
      await queryClient.invalidateQueries({ queryKey: ["platform-clients"] });
      toast.success("Assinatura atualizada");
    },
    onError: (error: unknown) => toast.error(error instanceof Error ? error.message : "Falha ao salvar"),
  });

  return (
    <AdminShell title="Assinaturas" subtitle="Cada workspace possui uma assinatura própria">
      {clients.isLoading ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : (clients.data ?? []).length === 0 ? (
        <p className="text-sm text-slate-400">Nenhum dado disponível.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Workspace</th>
                <th className="px-4 py-3">Plano</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">MRR</th>
                <th className="px-4 py-3">Fim do período</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {(clients.data ?? []).map((client) => (
                <tr key={client.id} className="border-t border-white/5">
                  <td className="px-4 py-3 font-medium">{client.name}</td>
                  <td className="px-4 py-3 text-slate-300">{client.plan ?? "—"}</td>
                  <td className="px-4 py-3">{client.status}</td>
                  <td className="px-4 py-3">{formatCurrency(client.mrr) ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {client.nextCharge ? new Date(client.nextCharge).toLocaleDateString("pt-BR") : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      className="text-xs text-primary hover:underline"
                      onClick={() => {
                        setEditing({ id: client.id, name: client.name });
                        setStatus((client.status as (typeof STATUSES)[number]) ?? "trial");
                        setPlanId("");
                        setAmount(client.mrr == null ? "" : String(client.mrr));
                        setPeriodEnd(client.nextCharge ? client.nextCharge.slice(0, 10) : "");
                      }}
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assinatura — {editing?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Plano</Label>
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Sem plano</option>
                {(plans.data ?? []).map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Status</Label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Ciclo</Label>
                <select
                  value={cycle}
                  onChange={(e) => setCycle(e.target.value as (typeof CYCLES)[number])}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {CYCLES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Valor cobrado</Label>
                <Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Fim do período</Label>
                <Input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
