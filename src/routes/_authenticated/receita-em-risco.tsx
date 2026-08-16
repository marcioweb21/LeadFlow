import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { MetricCard, NoData, PeriodFilter, RiskPill, SectionCard, SectionError, SectionSkeleton, brl } from "@/components/finance/bits";
import { BUSINESS_PERIODS } from "@/lib/finance/calc";
import { getRiskRevenue } from "@/lib/finance.functions";

export const Route = createFileRoute("/_authenticated/receita-em-risco")({
  head: () => ({
    meta: [
      { title: "Receita em Risco — LeadFlow" },
      { name: "description", content: "Clientes com sinais de risco, MRR ameaçado e ações de retenção da agência." },
      { property: "og:title", content: "Receita em Risco — LeadFlow" },
      { property: "og:description", content: "Clientes com sinais de risco e MRR ameaçado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RiskPage,
});

const today = new Date().toISOString().slice(0, 10);

function RiskPage() {
  const [period, setPeriod] = useState("this_month");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });
  const [level, setLevel] = useState<"all" | "high" | "medium" | "low">("all");

  const fetchRisk = useServerFn(getRiskRevenue);
  const query = useQuery({
    queryKey: ["risk-revenue", period, custom.from, custom.to],
    queryFn: () => fetchRisk({ data: { period, ...(period === "custom" ? custom : {}) } }),
    staleTime: 60_000,
  });
  const d = query.data;
  const rows = (d?.rows ?? []).filter((r) => level === "all" || r.level === level);

  return (
    <AppShell
      title="Receita em Risco"
      subtitle="Clientes com sinais objetivos de risco antes do cancelamento acontecer."
      actions={<PeriodFilter options={BUSINESS_PERIODS} value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />}
    >
      {query.isError ? <SectionError onRetry={() => query.refetch()} /> : null}

      {query.isLoading || !d ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SectionSkeleton key={i} height={110} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Receita em risco" value={brl(d.kpis.revenueAtRisk)} tone="danger" hint="MRR dos clientes com sinais de risco somado aos valores já vencidos." />
          <MetricCard label="MRR ameaçado" value={brl(d.kpis.mrr)} hint="Mensalidades ativas dos clientes listados abaixo." />
          <MetricCard label="Clientes com sinais" value={String(d.kpis.clients)} />
          <MetricCard label="Risco alto" value={String(d.kpis.high)} tone={d.kpis.high ? "danger" : "ok"} hint="Score acima de 60 pontos." />
        </div>
      )}

      <SectionCard
        className="mt-4"
        title="Clientes monitorados"
        description="Score calculado por sinais objetivos: inadimplência, atrasos, inatividade e pedido de cancelamento."
        action={
          <div className="flex gap-1 rounded-lg border border-border p-1 text-xs">
            {(["all", "high", "medium", "low"] as const).map((k) => (
              <button
                key={k}
                onClick={() => setLevel(k)}
                className={`rounded-md px-2 py-1 font-medium ${level === k ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
              >
                {k === "all" ? "Todos" : k === "high" ? "Alto" : k === "medium" ? "Médio" : "Baixo"}
              </button>
            ))}
          </div>
        }
      >
        {!d ? (
          <SectionSkeleton height={240} />
        ) : rows.length === 0 ? (
          <NoData title="Nenhum cliente com sinais de risco." description="Assim que houver atraso de pagamento, projeto vencido ou inatividade, o cliente aparece aqui." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 font-medium">Cliente</th>
                  <th className="pb-2 font-medium">Risco</th>
                  <th className="pb-2 font-medium">MRR</th>
                  <th className="pb-2 font-medium">Vencido</th>
                  <th className="pb-2 font-medium">Motivos</th>
                  <th className="pb-2 font-medium">Responsável</th>
                  <th className="pb-2 font-medium">Ação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.clientId} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5">
                      <p className="font-medium">{r.name}</p>
                      {r.company ? <p className="text-xs text-muted-foreground">{r.company}</p> : null}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-2">
                        <RiskPill level={r.level} label={r.levelLabel} />
                        <span className="text-xs text-muted-foreground">{r.score}</span>
                      </div>
                    </td>
                    <td className="py-2.5">{brl(r.mrr)}</td>
                    <td className="py-2.5">{r.overdueAmount ? <span className="text-red-600">{brl(r.overdueAmount)}</span> : "—"}</td>
                    <td className="py-2.5">
                      <ul className="space-y-0.5 text-xs text-muted-foreground">
                        {r.reasons.map((x) => (
                          <li key={x.label}>• {x.label}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="py-2.5 text-xs text-muted-foreground">{r.owner ?? "Sem responsável"}</td>
                    <td className="py-2.5">
                      <Link to="/clientes/$clientId" params={{ clientId: r.clientId }} className="text-xs font-medium text-primary underline">
                        Abrir ficha
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}
