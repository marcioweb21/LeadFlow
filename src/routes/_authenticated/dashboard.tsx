import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip as RTooltip, CartesianGrid } from "recharts";
import { ArrowRight, Calendar, ArrowUpRight } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppShell } from "@/components/app-shell";
import { formatCurrency } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { getDashboard } from "@/lib/crm.functions";
import { listAppointments } from "@/lib/scheduling.functions";
import { listTodayActions, getAgendaStats, getUpcomingMeetingsSummary } from "@/lib/agenda.functions";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AgendaEmpty,
  AgendaRow,
  BlockSkeleton,
  Card,
  CardTitle,
  FunnelStep,
  KpiCard,
  KpiSkeleton,
  LiveDot,
  PeriodFilter,
  PrioritiesEmpty,
  PriorityRow,
  RateRow,
  SourceRow,
  TicketRow,
  WidgetError,
  type AgendaItemData,
  type PriorityItemData,
} from "@/components/dashboard/widgets";
import { Badge } from "@/components/ui/badge";


export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard comercial — LeadFlow" },
      { name: "description", content: "Central de comando comercial: leads, prioridades do dia, agenda, funil e performance da sua operação." },
      { property: "og:title", content: "Dashboard comercial" },
      { property: "og:description", content: "Acompanhe sua operação comercial e saiba onde agir agora." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function delta(current: number, previous: number) {
  if (!previous) return current > 0 ? 100 : null;
  return ((current - previous) / previous) * 100;
}

function rate(a?: number, b?: number) {
  if (!b) return 0;
  return Math.round(((a ?? 0) / b) * 100);
}

const timeFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const dayTimeFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

function lateLabel(diffMs: number) {
  const mins = Math.round(diffMs / 60000);
  if (mins < 60) return `Atrasado há ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Atrasado há ${hours}h`;
  return `Atrasado há ${Math.round(hours / 24)} dia(s)`;
}

function DashboardPage() {
  const [days, setDays] = useState(30);
  const fetchDashboard = useServerFn(getDashboard);
  const fetchAppointments = useServerFn(listAppointments);

  const dashboard = useQuery({
    queryKey: ["dashboard", days],
    queryFn: () => fetchDashboard({ data: { days } }),
  });

  const todayRange = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    return { from: start.toISOString(), to: end.toISOString() };
  }, []);

  const agenda = useQuery({
    queryKey: ["dashboard-agenda", todayRange.from],
    queryFn: () => fetchAppointments({ data: todayRange }),
  });

  const { data: todayActions } = useQuery({
    queryKey: ["today-actions"],
    queryFn: () => listTodayActions(),
  });

  const { data: agendaStats } = useQuery({
    queryKey: ["agenda-stats"],
    queryFn: () => getAgendaStats(),
  });

  const { data: upcomingSummary } = useQuery({
    queryKey: ["upcoming-meetings-summary"],
    queryFn: () => getUpcomingMeetingsSummary(),
  });


  const data = dashboard.data;
  const c = data?.current;
  const p = data?.previous;

  const priorities = useMemo<PriorityItemData[]>(() => {
    if (!data) return [];
    const now = Date.now();
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    return data.nextActions
      .map((lead) => {
        const due = lead.next_action_at ? new Date(lead.next_action_at).getTime() : null;
        const severity: PriorityItemData["severity"] =
          due === null ? "next" : due < now ? "overdue" : due <= now + 3600000 ? "now" : due <= endOfDay.getTime() ? "today" : "next";
        return {
          id: lead.id,
          leadId: lead.id,
          name: lead.name,
          company: lead.company,
          action: lead.next_action ?? "Ação pendente",
          when: due ? `Prazo: ${dayTimeFmt.format(new Date(due))}` : null,
          severity,
          note: severity === "overdue" && due ? lateLabel(now - due) : null,
        } satisfies PriorityItemData;
      })
      .sort((a, b) => {
        const rank = { overdue: 0, now: 1, today: 2, next: 3 };
        return rank[a.severity] - rank[b.severity];
      });
  }, [data]);

  const visiblePriorities = priorities.slice(0, 6);

  const agendaItems = useMemo<AgendaItemData[]>(() => {
    const rows = agenda.data ?? [];
    const now = Date.now();
    const next = rows.find((r) => new Date(r.starts_at).getTime() >= now);
    return rows.map((r) => {
      const startsMs = new Date(r.starts_at).getTime();
      const diffMin = Math.round((startsMs - now) / 60000);
      const lead = (r as { leads?: { name?: string | null; company?: string | null } | null }).leads;
      return {
        id: r.id,
        time: timeFmt.format(new Date(r.starts_at)),
        title: r.notes?.trim() || "Reunião comercial",
        who: lead?.name ?? "Sem lead vinculado",
        status: r.status,
        highlight: next && next.id === r.id && diffMin >= 0 && diffMin <= 180 ? `Próxima em ${diffMin} min` : null,
      } satisfies AgendaItemData;
    });
  }, [agenda.data]);

  const funnel = data?.funnel ?? [];
  const funnelBase = funnel[0]?.value ?? 0;
  const totalSources = (data?.bySource ?? []).reduce((sum, s) => sum + s.value, 0);

  return (
    <TooltipProvider delayDuration={150}>
      <AppShell title="Dashboard" subtitle="Acompanhe sua operação comercial e saiba onde agir agora.">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <LiveDot />
          <PeriodFilter days={days} onChange={setDays} />
        </div>

        <div className="flex flex-col gap-5">
          {/* NÍVEL 1 — Resumo */}
          <div className="order-2 grid grid-cols-2 gap-3 lg:order-1 lg:grid-cols-4">
            {dashboard.isLoading || !c || !p ? (
              Array.from({ length: 4 }).map((_, i) => <KpiSkeleton key={i} />)
            ) : (
              <>
                <KpiCard label="Novos leads" value={c.leads} delta={delta(c.leads, p.leads)} />
                <KpiCard label="Agendamentos" value={c.scheduled} delta={delta(c.scheduled, p.scheduled)} />
                <KpiCard label="Clientes ganhos" value={c.won} delta={delta(c.won, p.won)} />
                <KpiCard label="Receita" value={formatCurrency(c.revenue)} delta={delta(c.revenue, p.revenue)} />
              </>
            )}
          </div>

          {/* NÍVEL 2 — Ação */}
          <div className="order-1 grid gap-4 lg:order-2 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle
                title="Prioridades"
                subtitle={
                  dashboard.isLoading
                    ? "Carregando itens…"
                    : priorities.length > 0
                      ? `${priorities.length} ${priorities.length === 1 ? "item precisa" : "itens precisam"} da sua atenção`
                      : "Itens que precisam da sua atenção agora."
                }
                action={
                  priorities.length > visiblePriorities.length ? (
                    <Link to="/tarefas">
                      <Button size="sm" variant="ghost" className="gap-1 text-xs">
                        Ver todas <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  ) : undefined
                }
              />
              {dashboard.isLoading ? (
                <BlockSkeleton lines={5} />
              ) : dashboard.isError ? (
                <WidgetError message="Não foi possível carregar as prioridades." onRetry={() => dashboard.refetch()} />
              ) : visiblePriorities.length === 0 ? (
                <PrioritiesEmpty />
              ) : (
                <ul className="divide-y divide-border">
                  {visiblePriorities.map((item) => (
                    <PriorityRow key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <CardTitle
                  title="Agenda de hoje"
                  subtitle={agendaStats && agendaStats.total > 0 ? `${agendaStats.total} reunião(ões) hoje` : "Compromissos do dia"}
                />
                <Link to="/agenda">
                  <Button variant="ghost" size="sm" className="h-7 text-[10px] uppercase font-bold text-primary">
                    Ver agenda <ArrowUpRight className="ml-1 h-3 w-3" />
                  </Button>
                </Link>
              </div>

              {agenda.isLoading ? (
                <BlockSkeleton lines={3} />
              ) : agenda.isError ? (
                <WidgetError message="Não foi possível carregar a agenda." onRetry={() => agenda.refetch()} />
              ) : agendaItems.length === 0 ? (
                <AgendaEmpty />
              ) : (
                <div className="space-y-4">
                  <div className="bg-primary/5 rounded-lg p-3 border border-primary/10">
                    <p className="text-xs font-bold text-primary">
                      {agendaStats?.total || 0} {agendaStats?.total === 1 ? 'reunião hoje' : 'reuniões hoje'}
                    </p>
                  </div>

                  <ul className="divide-y divide-border">
                    {agendaItems.map((item) => (
                      <AgendaRow key={item.id} item={item} />
                    ))}
                  </ul>

                  <div className="pt-4 border-t border-border">
                    <h4 className="text-[10px] font-bold uppercase text-muted-foreground mb-3">Próximas reuniões</h4>
                    <div className="space-y-3">
                      {(upcomingSummary || []).slice(1, 4).map((day: any) => (
                        <div key={day.date} className="flex items-center justify-between">
                          <p className="text-xs font-medium capitalize">{day.label}</p>
                          <Badge variant="outline" className="text-[9px] font-bold">
                            {day.count} {day.count === 1 ? 'reunião' : 'reuniões'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </Card>

          </div>

          {/* NÍVEL 3 — Pipeline */}
          <div className="order-3 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle title="Funil comercial" subtitle="Volume por etapa no período selecionado." />
              {dashboard.isLoading ? (
                <BlockSkeleton lines={5} />
              ) : funnelBase === 0 && funnel.every((s) => s.value === 0) ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Nenhum lead encontrado neste período.</p>
              ) : (
                <div className="space-y-3">
                  {funnel.map((step, i) => {
                    const prev = funnel[i - 1];
                    const conversion = prev && prev.value > 0 ? `${Math.round((step.value / prev.value) * 100)}%` : null;
                    return (
                      <FunnelStep
                        key={step.label}
                        label={step.label}
                        value={step.value}
                        base={funnelBase}
                        conversion={i === 0 ? null : conversion}
                        to={{ search: {} }}
                      />
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <CardTitle title="Performance comercial" subtitle="Taxas de conversão do período." />
              {dashboard.isLoading || !c ? (
                <BlockSkeleton lines={4} />
              ) : (
                <div className="space-y-4">
                  <RateRow
                    label="Taxa de agendamento"
                    pct={rate(c.scheduled, c.leads)}
                    hint="Percentual de leads que avançaram para um agendamento no período selecionado."
                  />
                  <RateRow
                    label="Taxa de comparecimento"
                    pct={rate(c.held, c.scheduled)}
                    hint="Percentual de reuniões realizadas em relação aos agendamentos."
                  />
                  <RateRow
                    label="Taxa de fechamento"
                    pct={rate(c.won, c.held)}
                    hint="Percentual de clientes ganhos em relação às reuniões realizadas."
                  />
                  <TicketRow value={c.won ? c.revenue / c.won : 0} hint="Valor médio das vendas fechadas no período selecionado." />
                  <p className="border-t border-border pt-3 text-[11px] text-muted-foreground">
                    {c.scheduled} agendamentos · {c.held} realizadas · {c.noShow} no-shows · {c.qualified} qualificados · {c.proposals} propostas
                  </p>
                </div>
              )}
            </Card>
          </div>

          {/* NÍVEL 4 — Análise */}
          <div className="order-4 grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardTitle title="Evolução de leads" subtitle="Novos leads por dia no período." />
              {dashboard.isLoading || !data ? (
                <BlockSkeleton lines={5} />
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" vertical={false} />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`}
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        minTickGap={24}
                        stroke="var(--color-muted-foreground)"
                      />
                      <YAxis allowDecimals={false} fontSize={11} tickLine={false} axisLine={false} width={24} stroke="var(--color-muted-foreground)" />
                      <RTooltip
                        contentStyle={{ borderRadius: 8, border: "1px solid var(--color-border)", fontSize: 12 }}
                        labelFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`}
                        formatter={(value: number) => [`${value} novos leads`, ""]}
                      />
                      <Line type="monotone" dataKey="value" stroke="var(--color-primary)" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card>
              <CardTitle title="Origem dos leads" subtitle="Distribuição por fonte no período." />
              {dashboard.isLoading ? (
                <BlockSkeleton lines={3} />
              ) : (data?.bySource.length ?? 0) === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">Ainda não existem dados suficientes para identificar a origem dos leads.</p>
              ) : (
                <div className="space-y-3">
                  {(data?.bySource ?? [])
                    .slice()
                    .sort((a, b) => b.value - a.value)
                    .map((s) => (
                      <SourceRow key={s.name} name={s.name} value={s.value} total={totalSources} />
                    ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </AppShell>
    </TooltipProvider>
  );
}
