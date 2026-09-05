import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { EmptyState, StatCard, formatCurrency } from "@/components/ui-bits";
import { getClientRisk } from "@/lib/intelligence.functions";
import { listRevenueAtRisk } from "@/lib/management.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/receita-em-risco")({
  head: () => ({
    meta: [
      { title: "Receita em Risco — LeadFlow" },
      {
        name: "description",
        content: "Score de risco por cliente com os fatores que ameaçam a receita: vencidos, renovações e queda de receita.",
      },
      { property: "og:title", content: "Receita em Risco" },
      { property: "og:description", content: "Score de risco por cliente, fatores e valores ameaçados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RevenueAtRiskPage,
});

const LEVEL_CLASS: Record<string, string> = {
  "Crítico": "bg-destructive/10 text-destructive",
  Alto: "bg-amber-500/10 text-amber-600",
  "Médio": "bg-primary/10 text-primary",
  Baixo: "bg-muted text-muted-foreground",
};

function RevenueAtRiskPage() {
  const risk = useServerFn(getClientRisk);
  const legacy = useServerFn(listRevenueAtRisk);
  const { data, isLoading } = useQuery({ queryKey: ["client-risk"], queryFn: () => risk() });
  const { data: detail } = useQuery({ queryKey: ["revenue-at-risk"], queryFn: () => legacy() });

  return (
    <AppShell
      title="Receita em Risco"
      subtitle="Score calculado automaticamente a partir de inadimplência, contratos, histórico e variação de receita."
    >
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <div className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-4">
            <StatCard label="Receita em risco" value={formatCurrency(data?.totals.revenueAtRisk ?? 0)} />
            <StatCard label="Clientes em risco" value={String(data?.totals.clients ?? 0)} />
            <StatCard label="Risco crítico" value={String(data?.totals.critical ?? 0)} />
            <StatCard label="Risco alto" value={String(data?.totals.high ?? 0)} />
          </section>

          {(data?.rows.length ?? 0) === 0 ? (
            <EmptyState
              title="Nenhum cliente em risco"
              description="Nenhuma cobrança vencida, contrato a vencer ou queda de receita detectada neste workspace."
            />
          ) : (
            <section className="space-y-3">
              {data?.rows.map((r) => (
                <article key={r.clientId} className="card-soft p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold">{r.name}</p>
                        <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", LEVEL_CLASS[r.level])}>
                          {r.level}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Score {r.score}/100 · Health Score {r.health}/100 ({r.healthLevel})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-semibold tabular-nums">{formatCurrency(r.revenueAtRisk)}</p>
                      <p className="text-xs text-muted-foreground">MRR atual {formatCurrency(r.mrr)}</p>
                    </div>
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {r.factors.map((f) => (
                      <li key={f.label} className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                        +{f.points} {f.label}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted-foreground">Ação recomendada: {r.recommendedAction}</p>
                </article>
              ))}
            </section>
          )}

          {(detail?.rows.length ?? 0) > 0 && (
            <section className="card-soft overflow-x-auto p-0">
              <p className="border-b border-border px-4 py-3 text-sm font-semibold">Origem dos valores</p>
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
                  {detail?.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">{r.client}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.reason}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.dueDate}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.daysLate > 0 ? `${r.daysLate}d` : "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.owner}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}
