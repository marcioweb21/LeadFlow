import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MetricCard, NoData, PeriodFilter, SectionCard, SectionError, SectionSkeleton, brl } from "@/components/finance/bits";
import { BUSINESS_PERIODS } from "@/lib/finance/calc";
import { getSosBoard } from "@/lib/finance.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/sos")({
  head: () => ({
    meta: [
      { title: "SOS — LeadFlow" },
      { name: "description", content: "Central de alertas críticos: inadimplência, clientes em risco, projetos e tarefas atrasadas." },
      { property: "og:title", content: "SOS — LeadFlow" },
      { property: "og:description", content: "Central de alertas críticos da operação da agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SosPage,
});

const today = new Date().toISOString().slice(0, 10);

function SosPage() {
  const [period, setPeriod] = useState("this_month");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });

  const fetchSos = useServerFn(getSosBoard);
  const query = useQuery({
    queryKey: ["sos-board", period, custom.from, custom.to],
    queryFn: () => fetchSos({ data: { period, ...(period === "custom" ? custom : {}) } }),
    staleTime: 30_000,
  });
  const d = query.data;
  const groups = [...new Set((d?.alerts ?? []).map((a) => a.group))];

  return (
    <AppShell
      title="SOS"
      subtitle="Tudo que está pegando fogo agora, em um só lugar."
      actions={<PeriodFilter options={BUSINESS_PERIODS} value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />}
    >
      {query.isError ? <SectionError onRetry={() => query.refetch()} /> : null}

      {query.isLoading || !d ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SectionSkeleton key={i} height={110} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <MetricCard label="Alertas críticos" value={String(d.summary.high)} tone={d.summary.high ? "danger" : "ok"} />
          <MetricCard label="Valor inadimplente" value={brl(d.summary.overdueAmount)} tone={d.summary.overdueAmount ? "danger" : "ok"} />
          <MetricCard label="Projetos atrasados" value={String(d.summary.lateProjects)} tone={d.summary.lateProjects ? "warn" : "ok"} to="/projetos" />
          <MetricCard label="Tarefas atrasadas" value={String(d.summary.lateTasks)} tone={d.summary.lateTasks ? "warn" : "ok"} to="/tarefas" />
          <MetricCard label="Vencem hoje" value={String(d.summary.dueToday)} hint="Cobranças com vencimento hoje." />
        </div>
      )}

      {!d ? (
        <SectionSkeleton height={300} />
      ) : d.alerts.length === 0 ? (
        <SectionCard className="mt-4" title="Sem fogo por aqui">
          <NoData title="Nenhum alerta crítico no momento." description="Pagamentos em dia, projetos no prazo e clientes sem sinais de risco." />
        </SectionCard>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {groups.map((g) => {
            const items = d.alerts.filter((a) => a.group === g);
            return (
              <SectionCard key={g} title={g} description={`${items.length} ${items.length === 1 ? "ocorrência" : "ocorrências"}`}>
                <ul className="space-y-2">
                  {items.map((a, i) => (
                    <li
                      key={`${a.title}-${i}`}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5",
                        a.level === "high" ? "border-red-200 bg-red-50/50" : "border-amber-200 bg-amber-50/40",
                      )}
                    >
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium">
                          {a.level === "high" ? <Flame className="h-3.5 w-3.5 text-red-600" /> : null}
                          <span className="truncate">{a.title}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">{a.detail}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {a.amount ? <p className="text-sm font-semibold">{brl(a.amount)}</p> : null}
                        {a.to ? (
                          <Link to={a.to} className="text-xs font-medium text-primary underline">
                            Resolver
                          </Link>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </SectionCard>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
