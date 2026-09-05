import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { listRevenueAtRisk } from "@/lib/management.functions";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/receita-em-risco")({
  head: () => ({
    meta: [
      { title: "Receita em Risco — LeadFlow" },
      {
        name: "description",
        content: "Cobranças vencidas, contratos inadimplentes e renovações próximas que ameaçam a receita da agência.",
      },
      { property: "og:title", content: "Receita em Risco" },
      { property: "og:description", content: "Vencidos, inadimplência e renovações pendentes por cliente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RevenueAtRiskPage,
});

function RevenueAtRiskPage() {
  const list = useServerFn(listRevenueAtRisk);
  const { data, isLoading } = useQuery({ queryKey: ["revenue-at-risk"], queryFn: () => list() });

  return (
    <AppShell title="Receita em Risco" subtitle="Valores que podem não entrar no caixa se nada for feito.">
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Total em risco" value={formatCurrency(data?.totals.total ?? 0)} />
            <StatCard label="Vencidos" value={formatCurrency(data?.totals.overdue ?? 0)} />
            <StatCard label="Contratos" value={formatCurrency(data?.totals.contracts ?? 0)} />
            <StatCard label="Renovações" value={formatCurrency(data?.totals.churnRisk ?? 0)} />
          </section>

          {(data?.rows.length ?? 0) === 0 ? (
            <EmptyState
              title="Nenhuma receita em risco"
              description="Nenhuma cobrança vencida nem contrato próximo do vencimento neste workspace."
            />
          ) : (
            <div className="card-soft overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Motivo</th>
                    <th className="px-4 py-3">Vencimento</th>
                    <th className="px-4 py-3">Atraso</th>
                    <th className="px-4 py-3">Responsável</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data?.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium">{r.client}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.reason}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.dueDate}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.daysLate > 0 ? `${r.daysLate} dias` : "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.owner}</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">{formatCurrency(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
