import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { StatCard, formatCurrency } from "@/components/ui-bits";
import { getBusinessView } from "@/lib/ops.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Visão do negócio — Operação Comercial" },
      { name: "description", content: "Funil completo de lead a cliente, taxas de agendamento, comparecimento e fechamento, receita e alertas." },
      { property: "og:title", content: "Visão do negócio" },
      { property: "og:description", content: "Funil, taxas de conversão, receita e alertas operacionais da agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

const RANGES = [
  { days: 7, label: "7 dias" },
  { days: 30, label: "30 dias" },
  { days: 90, label: "90 dias" },
];

function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const fetchView = useServerFn(getBusinessView);
  const { data, isLoading } = useQuery({ queryKey: ["business-view", days], queryFn: () => fetchView({ data: { days } }) });

  const maxSeries = Math.max(1, ...(data?.series ?? []).map((s) => s.leads));
  const maxFunnel = Math.max(1, ...(data?.funnel ?? []).map((f) => f.value));

  return (
    <AppShell
      title="Visão do negócio"
      subtitle="Do lead ao cliente, com taxas e alertas"
      actions={
        <div className="flex gap-1">
          {RANGES.map((r) => (
            <button
              key={r.days}
              onClick={() => setDays(r.days)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium",
                days === r.days ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      {isLoading || !data ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Leads" value={data.cards.leads.value} delta={data.cards.leads.delta} hint="vs. período anterior" />
            <StatCard label="Qualificados" value={data.cards.qualified.value} delta={data.cards.qualified.delta} />
            <StatCard label="Agendamentos" value={data.cards.appointments.value} delta={data.cards.appointments.delta} />
            <StatCard label="Receita ganha" value={formatCurrency(data.cards.revenue.value)} delta={data.cards.revenue.delta} />
            <StatCard label="Reuniões realizadas" value={data.cards.completed.value} />
            <StatCard label="No-shows" value={data.cards.noShows.value} />
            <StatCard label="Propostas" value={data.cards.proposals.value} />
            <StatCard label="Clientes fechados" value={data.cards.won.value} delta={data.cards.won.delta} />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Taxa de agendamento", value: data.rates.scheduling },
              { label: "Taxa de comparecimento", value: data.rates.attendance },
              { label: "Taxa de fechamento", value: data.rates.closing },
            ].map((rate) => (
              <div key={rate.label} className="card-soft p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{rate.label}</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{rate.value}%</p>
                <div className="mt-2 h-1.5 rounded-full bg-muted">
                  <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.min(100, rate.value)}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Funil completo</h2>
              <div className="mt-4 space-y-2">
                {data.funnel.map((step) => (
                  <div key={step.label} className="flex items-center gap-3">
                    <span className="w-40 shrink-0 text-xs text-muted-foreground">{step.label}</span>
                    <div className="h-6 flex-1 rounded-md bg-muted">
                      <div
                        className="flex h-6 items-center justify-end rounded-md bg-primary px-2 text-xs font-medium text-primary-foreground"
                        style={{ width: `${Math.max(6, (step.value / maxFunnel) * 100)}%` }}
                      >
                        {step.value}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Leads por dia</h2>
              <div className="mt-4 flex h-40 items-end gap-1">
                {data.series.map((point) => (
                  <div key={point.day} className="flex flex-1 flex-col items-center gap-1" title={`${point.day}: ${point.leads} leads`}>
                    <div className="w-full rounded-t bg-primary/70" style={{ height: `${(point.leads / maxSeries) * 100}%`, minHeight: 2 }} />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Período de {days} dias</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Origens</h2>
              <div className="mt-3 space-y-2">
                {data.sources.length === 0 && <p className="text-xs text-muted-foreground">Sem dados no período.</p>}
                {data.sources.map((source) => (
                  <div key={source.name} className="flex items-center justify-between text-sm">
                    <span className="capitalize">{source.name}</span>
                    <span className="font-medium tabular-nums">{source.value}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Alertas</h2>
              <div className="mt-3 space-y-2">
                {data.alerts.length === 0 && <p className="text-xs text-muted-foreground">Operação em dia. Nenhum alerta.</p>}
                {data.alerts.map((alert: any, index: number) => (
                  <div
                    key={index}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-sm",
                      alert.level === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900",
                    )}
                  >
                    {alert.text}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
