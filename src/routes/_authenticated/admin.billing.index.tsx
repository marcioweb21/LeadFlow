import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminCard, AdminShell } from "@/components/admin/admin-shell";
import { BillingEmpty, BillingTabs, StatusBadge, money } from "@/components/admin/billing-bits";
import { SUBSCRIPTION_LABEL, getBillingOverview } from "@/lib/billing.functions";

export const Route = createFileRoute("/_authenticated/admin/billing/")({
  head: () => ({
    meta: [
      { title: "Cobrança — Administração Lead Flow" },
      { name: "description", content: "Receita recorrente, assinaturas, inadimplência e cancelamentos do Lead Flow." },
      { property: "og:title", content: "Cobrança — Administração Lead Flow" },
      { property: "og:description", content: "Indicadores de assinatura e receita da plataforma Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingOverview,
});

const CHART_STYLE = {
  grid: "rgba(255,255,255,0.06)",
  axis: "#94a3b8",
};

function BillingOverview() {
  const { data, isLoading } = useQuery({ queryKey: ["billing-overview"], queryFn: () => getBillingOverview() });

  return (
    <AdminShell title="Cobrança" subtitle="Receita, assinaturas e situação dos workspaces">
      <BillingTabs />
      {isLoading || !data ? (
        <div className="text-sm text-slate-400">Carregando…</div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminCard label="MRR" value={money(data.mrr)} hint="Receita recorrente mensal" />
            <AdminCard label="Receita do mês" value={money(data.revenueMonth)} />
            <AdminCard label="Receita do ano" value={money(data.revenueYear)} />
            <AdminCard label="ARR" value={money(data.arr)} />
            <AdminCard label="Clientes ativos" value={data.activeClients} />
            <AdminCard label="Assinaturas ativas" value={data.activeSubscriptions} />
            <AdminCard label="Em atraso" value={data.pastDue} />
            <AdminCard label="Em carência" value={data.inGrace} />
            <AdminCard label="Workspaces restritos" value={data.restrictedWorkspaces} />
            <AdminCard label="Workspaces suspensos" value={data.suspendedWorkspaces} />
            <AdminCard label="Cancelamentos" value={data.canceled} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <section className="rounded-xl border border-white/10 bg-white/5 p-4">
              <h2 className="text-sm font-medium">Receita nos últimos 12 meses</h2>
              {data.months.every((m) => m.revenue === 0) ? (
                <p className="mt-6 text-sm text-slate-400">Sem dados suficientes.</p>
              ) : (
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.months}>
                      <CartesianGrid stroke={CHART_STYLE.grid} vertical={false} />
                      <XAxis dataKey="label" stroke={CHART_STYLE.axis} fontSize={12} />
                      <YAxis stroke={CHART_STYLE.axis} fontSize={12} />
                      <Tooltip formatter={(v: number) => money(v)} />
                      <Line type="monotone" dataKey="revenue" stroke="#22d3ee" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-white/10 bg-white/5 p-4">
              <h2 className="text-sm font-medium">Novas assinaturas e cancelamentos</h2>
              {data.months.every((m) => m.created === 0 && m.canceled === 0) ? (
                <p className="mt-6 text-sm text-slate-400">Sem dados suficientes.</p>
              ) : (
                <div className="mt-4 h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.months}>
                      <CartesianGrid stroke={CHART_STYLE.grid} vertical={false} />
                      <XAxis dataKey="label" stroke={CHART_STYLE.axis} fontSize={12} />
                      <YAxis stroke={CHART_STYLE.axis} fontSize={12} allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="created" name="Novas" fill="#34d399" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="canceled" name="Cancelamentos" fill="#f87171" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-white/10 bg-white/5 p-4">
            <h2 className="text-sm font-medium">Status das assinaturas</h2>
            {data.byStatus.length === 0 ? (
              <div className="mt-4">
                <BillingEmpty message="Você ainda não possui assinaturas." />
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-3">
                {data.byStatus.map((row) => (
                  <div key={row.status} className="flex items-center gap-2 rounded-lg bg-white/5 px-3 py-2">
                    <StatusBadge status={row.status} label={SUBSCRIPTION_LABEL[row.status] ?? row.status} />
                    <span className="text-sm font-semibold">{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
