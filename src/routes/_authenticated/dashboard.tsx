import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { StatCard, formatCurrency, PriorityBadge, formatDateTime, EmptyState } from "@/components/ui-bits";
import { getDashboard, completeTask } from "@/lib/crm.functions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Visão do negócio — Operação Comercial" },
      { name: "description", content: "Indicadores comerciais e operacionais da sua agência: leads, agendamentos, receita e ações prioritárias." },
      { property: "og:title", content: "Visão do negócio" },
      { property: "og:description", content: "Indicadores comerciais e operacionais da sua operação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

const PERIODS = [
  { label: "Hoje", days: 1 },
  { label: "7 dias", days: 7 },
  { label: "30 dias", days: 30 },
  { label: "90 dias", days: 90 },
];

function delta(current: number, previous: number) {
  if (!previous) return current > 0 ? 100 : null;
  return ((current - previous) / previous) * 100;
}

function DashboardPage() {
  const [days, setDays] = useState(30);
  const queryClient = useQueryClient();
  const fetchDashboard = useServerFn(getDashboard);
  const complete = useServerFn(completeTask);

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", days],
    queryFn: () => fetchDashboard({ data: { days } }),
  });

  const doneMutation = useMutation({
    mutationFn: (id: string) => complete({ data: { id } }),
    onSuccess: () => {
      toast.success("Ação concluída");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const c = data?.current;
  const p = data?.previous;
  const rate = (a?: number, b?: number) => (b ? `${Math.round(((a ?? 0) / b) * 100)}%` : "0%");

  return (
    <AppShell title="Visão do negócio" subtitle="Indicadores comerciais e operacionais da sua operação.">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Dados ao vivo
        </span>
        <div className="ml-auto flex rounded-lg border border-border bg-card p-1">
          {PERIODS.map((period) => (
            <button
              key={period.days}
              onClick={() => setDays(period.days)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                days === period.days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {period.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading || !c || !p ? (
        <p className="text-sm text-muted-foreground">Carregando indicadores…</p>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Novos leads" value={c.leads} delta={delta(c.leads, p.leads)} hint="vs. período anterior" />
            <StatCard label="Leads qualificados" value={c.qualified} hint={rate(c.qualified, c.leads) + " do total"} delta={delta(c.qualified, p.qualified)} />
            <StatCard label="Agendamentos" value={c.scheduled} delta={delta(c.scheduled, p.scheduled)} hint="vs. período anterior" />
            <StatCard label="Reuniões realizadas" value={c.held} delta={delta(c.held, p.held)} hint="vs. período anterior" />
            <StatCard label="No-shows" value={c.noShow} hint={rate(c.noShow, c.scheduled) + " dos agendamentos"} />
            <StatCard label="Propostas" value={c.proposals} delta={delta(c.proposals, p.proposals)} />
            <StatCard label="Clientes ganhos" value={c.won} delta={delta(c.won, p.won)} />
            <StatCard label="Receita" value={formatCurrency(c.revenue)} delta={delta(c.revenue, p.revenue)} />
            <StatCard label="Taxa de agendamento" value={rate(c.scheduled, c.leads)} hint="agendados / leads" />
            <StatCard label="Taxa de comparecimento" value={rate(c.held, c.scheduled)} hint="realizadas / agendadas" />
            <StatCard label="Taxa de fechamento" value={rate(c.won, c.held)} hint="ganhos / reuniões" />
            <StatCard label="Ticket médio" value={formatCurrency(c.won ? c.revenue / c.won : 0)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            {[
              { label: "Ações atrasadas", value: data.todayActivity.overdue, dot: "bg-rose-500" },
              { label: "Ações para agora", value: data.todayActivity.now, dot: "bg-orange-500" },
              { label: "Ações para hoje", value: data.todayActivity.today, dot: "bg-amber-500" },
              { label: "Reuniões hoje", value: data.todayActivity.meetings, dot: "bg-emerald-500" },
            ].map((item) => (
              <Link
                key={item.label}
                to="/tarefas"
                className="card-soft flex items-center gap-3 p-4 transition-colors hover:border-primary/40"
              >
                <span className={cn("h-2.5 w-2.5 rounded-full", item.dot)} />
                <span className="text-2xl font-semibold tabular-nums">{item.value}</span>
                <span className="text-sm text-muted-foreground">{item.label}</span>
              </Link>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card-soft p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold">Próximas ações</h2>
              <p className="text-xs text-muted-foreground">Leads que exigem atenção do SDR agora.</p>
              <div className="mt-4 divide-y divide-border">
                {data.nextActions.length === 0 && <p className="py-6 text-sm text-muted-foreground">Nenhuma ação pendente.</p>}
                {data.nextActions.map((lead) => (
                  <div key={lead.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{lead.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {lead.company ?? "Sem empresa"}
                        {lead.meeting_at ? ` · 📅 ${formatDateTime(lead.meeting_at)}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm">{lead.next_action}</p>
                      <p className="text-xs text-muted-foreground">Prazo: {formatDateTime(lead.next_action_at)}</p>
                    </div>
                    <PriorityBadge dueAt={lead.next_action_at} />
                    <Link to="/leads" search={{ lead: lead.id }}>
                      <Button size="sm" variant="outline">Abrir lead</Button>
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Conversão do funil</h2>
              <div className="mt-4 space-y-3">
                {data.funnel.map((step, i) => {
                  const base = data.funnel[0]?.value || 1;
                  return (
                    <div key={step.label}>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{step.label}</span>
                        <span className="font-medium tabular-nums">{step.value}</span>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary"
                          style={{ width: `${Math.max(4, (step.value / base) * 100)}%`, opacity: 1 - i * 0.12 }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div className="card-soft p-5 lg:col-span-2">
              <h2 className="text-sm font-semibold">Evolução de leads</h2>
              <div className="mt-4 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(8) + "/" + d.slice(5, 7)} fontSize={11} stroke="var(--color-muted-foreground)" />
                    <YAxis allowDecimals={false} fontSize={11} stroke="var(--color-muted-foreground)" width={24} />
                    <Tooltip />
                    <Line type="monotone" dataKey="value" stroke="var(--color-primary)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="card-soft p-5">
              <h2 className="text-sm font-semibold">Origem dos leads</h2>
              <div className="mt-4 space-y-3">
                {data.bySource.length === 0 && <p className="text-sm text-muted-foreground">Sem dados no período.</p>}
                {data.bySource.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">{s.name}</span>
                    <span className="font-medium tabular-nums">{s.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {data.nextActions.length === 0 && c.leads === 0 && (
            <EmptyState title="Sem dados ainda" description="Publique um quiz ou cadastre um lead para começar." />
          )}
          <p className="text-xs text-muted-foreground">
            Ações concluídas somem daqui automaticamente.{" "}
            <button className="underline" onClick={() => doneMutation.mutate(data.nextActions[0]?.id ?? "")} hidden />
          </p>
        </div>
      )}
    </AppShell>
  );
}
