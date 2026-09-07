import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTable, BillingTabs, StatusBadge, money, shortDate } from "@/components/admin/billing-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  INTERVAL_LABEL,
  SUBSCRIPTION_LABEL,
  WORKSPACE_STATUS_LABEL,
  listBillingSubscriptions,
  setSubscriptionStatus,
} from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/subscriptions")({
  head: () => ({
    meta: [
      { title: "Assinaturas — Cobrança Lead Flow" },
      { name: "description", content: "Assinaturas dos clientes do Lead Flow, com plano, valor, status e vencimento." },
      { property: "og:title", content: "Assinaturas — Cobrança Lead Flow" },
      { property: "og:description", content: "Controle de assinaturas dos workspaces do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingSubscriptions,
});

const FILTERS = [
  { key: "all", label: "Todas" },
  { key: "active", label: "Ativas" },
  { key: "trialing", label: "Trial" },
  { key: "past_due", label: "Em atraso" },
  { key: "grace_period", label: "Em carência" },
  { key: "suspended", label: "Suspensas" },
  { key: "canceled", label: "Canceladas" },
] as const;

function BillingSubscriptions() {
  const queryClient = useQueryClient();
  const changeStatus = useServerFn(setSubscriptionStatus);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [detail, setDetail] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["billing-subscriptions"],
    queryFn: () => listBillingSubscriptions(),
  });

  const mutation = useMutation({
    mutationFn: (vars: { subscriptionId: string; status: string; workspaceStatus?: string }) =>
      changeStatus({ data: vars as never }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["billing-subscriptions"] });
      queryClient.invalidateQueries({ queryKey: ["billing-overview"] });
      toast.success("Assinatura atualizada");
      setDetail(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((row: any) => {
      const status = row.status === "trial" ? "trialing" : row.status;
      if (filter !== "all" && status !== filter) return false;
      if (!term) return true;
      return [row.organizations?.name, row.organizations?.legal_name, row.organizations?.slug, row.id]
        .filter(Boolean)
        .some((v: string) => v.toLowerCase().includes(term));
    });
  }, [data, filter, search]);

  return (
    <AdminShell title="Assinaturas" subtitle="Uma assinatura por workspace">
      <BillingTabs />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={
                filter === f.key
                  ? "rounded-lg bg-white/10 px-3 py-1.5 text-sm font-medium text-white"
                  : "rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
              }
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por empresa, workspace ou ID"
          className="sm:max-w-xs"
        />
      </div>

      {isLoading ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : rows.length === 0 ? (
        <BillingEmpty message="Você ainda não possui assinaturas." />
      ) : (
        <BillingTable
          head={["Empresa", "Workspace", "Plano", "Valor", "Periodicidade", "Status", "Próx. vencimento", "Início", "Workspace", ""]}
        >
          {rows.map((row: any) => (
            <tr key={row.id} className="hover:bg-white/5">
              <td className="px-4 py-3">{row.organizations?.legal_name ?? row.organizations?.name ?? "—"}</td>
              <td className="px-4 py-3 text-slate-400">{row.organizations?.slug ?? "—"}</td>
              <td className="px-4 py-3">{row.plans?.name ?? "—"}</td>
              <td className="px-4 py-3">{money(row.amount)}</td>
              <td className="px-4 py-3 text-slate-400">
                {INTERVAL_LABEL[row.billing_interval ?? row.billing_cycle] ?? "—"}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} label={SUBSCRIPTION_LABEL[row.status] ?? row.status} />
              </td>
              <td className="px-4 py-3 text-slate-400">{shortDate(row.next_billing_date ?? row.current_period_end)}</td>
              <td className="px-4 py-3 text-slate-400">{shortDate(row.started_at)}</td>
              <td className="px-4 py-3">
                <StatusBadge
                  status={row.organizations?.status ?? "active"}
                  label={WORKSPACE_STATUS_LABEL[row.organizations?.status ?? "active"] ?? "—"}
                />
              </td>
              <td className="px-4 py-3 text-right">
                <Button size="sm" variant="ghost" onClick={() => setDetail(row)}>
                  Detalhes
                </Button>
              </td>
            </tr>
          ))}
        </BillingTable>
      )}

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalhes da assinatura</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 text-sm">
              <Section title="Cliente">
                <Row label="Empresa" value={detail.organizations?.legal_name ?? detail.organizations?.name ?? "—"} />
                <Row label="Workspace" value={detail.organizations?.slug ?? "—"} />
                <Row
                  label="Situação do workspace"
                  value={WORKSPACE_STATUS_LABEL[detail.organizations?.status ?? "active"] ?? "—"}
                />
              </Section>
              <Section title="Plano">
                <Row label="Nome" value={detail.plans?.name ?? "—"} />
                <Row label="Valor" value={money(detail.amount ?? detail.plans?.price)} />
                <Row
                  label="Periodicidade"
                  value={INTERVAL_LABEL[detail.billing_interval ?? detail.billing_cycle] ?? "—"}
                />
              </Section>
              <Section title="Assinatura">
                <Row label="Status" value={SUBSCRIPTION_LABEL[detail.status] ?? detail.status} />
                <Row label="Início" value={shortDate(detail.started_at)} />
                <Row label="Próxima cobrança" value={shortDate(detail.next_billing_date)} />
                <Row
                  label="Período atual"
                  value={`${shortDate(detail.current_period_start)} — ${shortDate(detail.current_period_end)}`}
                />
                <Row label="Cancelada em" value={shortDate(detail.canceled_at)} />
                <Row
                  label="Carência até"
                  value={
                    detail.grace_period_until
                      ? `${shortDate(detail.grace_period_until)} (${Math.max(
                          0,
                          Math.ceil((new Date(detail.grace_period_until).getTime() - Date.now()) / 86400000),
                        )} dias restantes)`
                      : "—"
                  }
                />
              </Section>
              <Section title="Gateway">
                <Row label="Provider" value={detail.provider ?? "—"} />
                <Row label="Customer ID" value={detail.provider_customer_id ?? "—"} />
                <Row label="Subscription ID" value={detail.provider_subscription_id ?? "—"} />
              </Section>
              <DialogFooter className="flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({ subscriptionId: detail.id, status: "active", workspaceStatus: "active" })
                  }
                >
                  Marcar como ativa
                </Button>
                <Button
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({ subscriptionId: detail.id, status: "grace_period", workspaceStatus: "restricted" })
                  }
                >
                  Colocar em carência
                </Button>
                <Button
                  variant="destructive"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({ subscriptionId: detail.id, status: "suspended", workspaceStatus: "suspended" })
                  }
                >
                  Suspender
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">{title}</p>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
