import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getPlatformOverview, type PeriodKey } from "@/lib/platform.functions";
import { AdminCard, AdminShell, formatCurrency } from "@/components/admin/admin-shell";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Visão Geral — Administração Lead Flow" },
      { name: "description", content: "Acompanhe clientes, workspaces, MRR e crescimento da plataforma Lead Flow." },
      { property: "og:title", content: "Visão Geral — Administração Lead Flow" },
      { property: "og:description", content: "Clientes, workspaces, receita recorrente e crescimento do Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminOverview,
});

const PERIOD_OPTIONS: Array<{ key: PeriodKey; label: string }> = [
  { key: "today", label: "Hoje" },
  { key: "7d", label: "7 dias" },
  { key: "30d", label: "30 dias" },
  { key: "90d", label: "90 dias" },
  { key: "12m", label: "12 meses" },
];

function AdminOverview() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["platform-overview", period, customFrom, customTo],
    queryFn: () =>
      getPlatformOverview({
        data: {
          period,
          from: period === "custom" ? customFrom || undefined : undefined,
          to: period === "custom" ? customTo || undefined : undefined,
        },
      }),
  });

  return (
    <AdminShell
      title="Visão Geral"
      subtitle="Saúde do Lead Flow como plataforma"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {PERIOD_OPTIONS.map((option) => (
            <button
              key={option.key}
              onClick={() => setPeriod(option.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                period === option.key
                  ? "border-white/40 bg-white/10 text-white"
                  : "border-white/10 text-slate-400 hover:text-white",
              )}
            >
              {option.label}
            </button>
          ))}
          <button
            onClick={() => setPeriod("custom")}
            className={cn(
              "rounded-full border px-3 py-1 text-xs transition-colors",
              period === "custom" ? "border-white/40 bg-white/10 text-white" : "border-white/10 text-slate-400",
            )}
          >
            Personalizado
          </button>
          {period === "custom" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-md border border-white/10 bg-transparent px-2 py-1 text-xs"
              />
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-md border border-white/10 bg-transparent px-2 py-1 text-xs"
              />
            </div>
          )}
        </div>
      }
    >
      {isLoading || !data ? (
        <p className="text-sm text-slate-400">Carregando…</p>
      ) : (
        <div className="space-y-8">
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminCard label="Total de clientes" value={data.totals.clients} />
            <AdminCard label="Clientes ativos" value={data.totals.active} />
            <AdminCard label="Em trial" value={data.totals.trial} />
            <AdminCard label="Cancelados" value={data.totals.canceled} />
            <AdminCard label="Workspaces" value={data.totals.workspaces} />
            <AdminCard label="Novos clientes" value={data.totals.newClients} hint="No período selecionado" />
            <AdminCard label="Em atraso" value={data.totals.pastDue} />
            <AdminCard label="Leads criados" value={data.totals.newLeads} hint="No período selecionado" />
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <AdminCard label="MRR" value={formatCurrency(data.revenue.mrr)} />
            <AdminCard label="ARR" value={formatCurrency(data.revenue.arr)} />
            <AdminCard label="Ticket médio" value={formatCurrency(data.revenue.averageTicket)} />
            <AdminCard
              label="Churn"
              value={data.revenue.churnRate === null ? null : `${data.revenue.churnRate.toFixed(1)}%`}
            />
          </section>

          <section className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="mb-3 text-sm font-medium">Novos clientes por mês</p>
            {data.series.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum dado disponível.</p>
            ) : (
              <div className="flex items-end gap-2">
                {data.series.map((point) => {
                  const max = Math.max(...data.series.map((p) => p.newClients), 1);
                  return (
                    <div key={point.month} className="flex flex-1 flex-col items-center gap-2">
                      <div
                        className="w-full rounded-t bg-primary/70"
                        style={{ height: `${(point.newClients / max) * 120 + 4}px` }}
                      />
                      <span className="text-[10px] text-slate-500">{point.month.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </AdminShell>
  );
}
