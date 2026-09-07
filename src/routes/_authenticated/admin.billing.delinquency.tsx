import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AdminCard, AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTable, BillingTabs, StatusBadge, money, shortDate } from "@/components/admin/billing-bits";
import { SUBSCRIPTION_LABEL, WORKSPACE_STATUS_LABEL, getDelinquency } from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/delinquency")({
  head: () => ({
    meta: [
      { title: "Inadimplência — Cobrança Lead Flow" },
      { name: "description", content: "Clientes em atraso, valores em aberto, carência e workspaces suspensos." },
      { property: "og:title", content: "Inadimplência — Cobrança Lead Flow" },
      { property: "og:description", content: "Acompanhamento de atrasos e carência dos clientes do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingDelinquency,
});

function BillingDelinquency() {
  const { data, isLoading } = useQuery({ queryKey: ["billing-delinquency"], queryFn: () => getDelinquency() });

  return (
    <AdminShell title="Inadimplência" subtitle="Atrasos, carência e suspensões">
      <BillingTabs />

      {isLoading || !data ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminCard label="Clientes em atraso" value={data.totals.late} />
            <AdminCard label="Valor em aberto" value={money(data.totals.openAmount)} />
            <AdminCard label="Em carência" value={data.totals.inGrace} />
            <AdminCard label="Workspaces suspensos" value={data.totals.suspended} />
          </div>

          {data.rows.length === 0 ? (
            <BillingEmpty message="Nenhum cliente inadimplente." />
          ) : (
            <BillingTable
              head={["Cliente", "Valor em aberto", "Dias de atraso", "Vencimento", "Carência até", "Assinatura", "Workspace"]}
            >
              {data.rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">{row.name}</td>
                  <td className="px-4 py-3">{money(row.openAmount)}</td>
                  <td className="px-4 py-3 text-slate-400">{row.daysLate ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-400">{shortDate(row.dueDate)}</td>
                  <td className="px-4 py-3 text-slate-400">{shortDate(row.graceUntil)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={row.subscriptionStatus}
                      label={SUBSCRIPTION_LABEL[row.subscriptionStatus] ?? row.subscriptionStatus}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      status={row.workspaceStatus ?? "active"}
                      label={WORKSPACE_STATUS_LABEL[row.workspaceStatus ?? "active"] ?? "—"}
                    />
                  </td>
                </tr>
              ))}
            </BillingTable>
          )}
        </div>
      )}
    </AdminShell>
  );
}
