import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/app-shell";
import { MetricCard, PeriodFilter, SectionCard, SectionError, SectionSkeleton, ShareBars, NoData, brl, brlShort, pct } from "@/components/finance/bits";
import { BUSINESS_PERIODS, monthLabel } from "@/lib/finance/calc";
import { getBusinessOverview } from "@/lib/finance.functions";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Visão do Negócio — LeadFlow" },
      { name: "description", content: "Crescimento, receita, recorrência, operação e saúde da carteira da agência em uma única visão." },
      { property: "og:title", content: "Visão do Negócio — LeadFlow" },
      { property: "og:description", content: "Crescimento, receita, recorrência, operação e saúde da carteira da agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BusinessViewPage,
});

const today = new Date().toISOString().slice(0, 10);

function BusinessViewPage() {
  const [period, setPeriod] = useState("this_month");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });
  const [serie, setSerie] = useState<"revenue" | "result" | "mrr">("revenue");

  const fetchOverview = useServerFn(getBusinessOverview);
  const query = useQuery({
    queryKey: ["business-overview", period, custom.from, custom.to],
    queryFn: () => fetchOverview({ data: { period, ...(period === "custom" ? custom : {}) } }),
    staleTime: 60_000,
  });
  const d = query.data;

  return (
    <AppShell
      title="Visão do Negócio"
      subtitle="Acompanhe crescimento, receita, operação e saúde da sua agência."
      actions={<PeriodFilter options={BUSINESS_PERIODS} value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />}
    >
      {query.isError ? <SectionError onRetry={() => query.refetch()} /> : null}

      {/* 1. Indicadores principais */}
      {query.isLoading || !d ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <SectionSkeleton key={i} height={112} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <MetricCard
            label="Receita"
            value={brlShort(d.kpis.revenue.value)}
            fullValue={brl(d.kpis.revenue.value)}
            variation={d.kpis.revenue.variation}
            hint="Receitas com pagamento confirmado, pela data de competência do período."
            to="/financeiro/lancamentos"
          />
          <MetricCard
            label="MRR"
            value={d.kpis.mrr.hasClassification ? brlShort(d.kpis.mrr.value) : "—"}
            fullValue={brl(d.kpis.mrr.value)}
            hint="Soma das mensalidades ativas dos clientes ativos. Projetos pontuais não entram."
            lines={
              d.kpis.mrr.hasClassification ? (
                <span>{d.kpis.mrr.services} serviços recorrentes ativos</span>
              ) : (
                <span>Classifique os serviços como recorrentes para calcular</span>
              )
            }
            to="/financeiro/clientes"
          />
          <MetricCard
            label="Resultado"
            value={brlShort(d.kpis.result.value)}
            fullValue={brl(d.kpis.result.value)}
            hint="Receita recebida menos despesas pagas no período. Não considera impostos e obrigações não lançadas."
            lines={
              <>
                <span className="block">Receita {brl(d.kpis.result.revenue)}</span>
                <span className="block">Despesas {brl(d.kpis.result.expenses)}</span>
              </>
            }
            to="/financeiro/overview"
          />
          <MetricCard
            label="Clientes ativos"
            value={String(d.kpis.activeClients.value)}
            hint="Clientes com status ativo e sem data de encerramento."
            lines={
              <span>
                +{d.kpis.activeClients.started} novos · -{d.kpis.activeClients.ended} encerrados
              </span>
            }
            to="/clientes"
          />
          <MetricCard
            label="Ticket médio da carteira"
            value={d.kpis.mrr.hasClassification ? brlShort(d.kpis.ticket.portfolio) : "—"}
            fullValue={brl(d.kpis.ticket.portfolio)}
            hint="MRR dividido pelo número de clientes ativos. Não misturar com o ticket de novas vendas."
            lines={<span>Novas vendas {brl(d.kpis.ticket.newSales)}</span>}
          />
          <MetricCard
            label="Churn"
            value={pct(d.kpis.churn.rate)}
            tone={d.kpis.churn.clients ? "danger" : "default"}
            hint="Clientes recorrentes encerrados no período sobre a base do período. Contratos concluídos não contam como churn."
            lines={
              <>
                <span className="block">{d.kpis.churn.clients} clientes cancelaram</span>
                <span className="block">{brl(d.kpis.churn.lostMrr)} de MRR perdido</span>
              </>
            }
            to="/financeiro/churn"
          />
        </div>
      )}

      {/* Pontos de atenção */}
      {d ? (
        <SectionCard className="mt-4" title="Pontos de atenção" description="Resumo do que precisa de decisão. O detalhamento crítico fica no SOS.">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <AttentionItem to="/receita-em-risco" label={`${brl(d.attention.riskRevenue)} de receita em risco`} sub={`${d.attention.riskClients} clientes com sinais`} tone="danger" />
            <AttentionItem to="/financeiro/inadimplencia" label={`${brl(d.attention.overdue)} inadimplente`} sub="Cobranças vencidas" tone="danger" />
            <AttentionItem to="/projetos" label={`${d.attention.lateProjects} projetos atrasados`} sub="Prazo já vencido" tone="warn" />
            <AttentionItem to="/financeiro/churn" label={`${d.attention.churnedClients} clientes cancelaram`} sub="No período selecionado" tone="warn" />
          </div>
          {d.insights.length ? (
            <ul className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
              {d.insights.map((i) => (
                <li key={i}>• {i}</li>
              ))}
            </ul>
          ) : null}
        </SectionCard>
      ) : null}

      {/* 2. Receita */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SectionCard
          className="lg:col-span-2"
          title="Evolução da receita"
          description="Mês a mês, pela data de competência."
          action={
            <div className="flex gap-1 rounded-lg border border-border p-1 text-xs">
              {(["revenue", "result", "mrr"] as const).map((k) => (
                <button
                  key={k}
                  onClick={() => setSerie(k)}
                  className={`rounded-md px-2 py-1 font-medium ${serie === k ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
                >
                  {k === "revenue" ? "Receita" : k === "result" ? "Resultado" : "MRR"}
                </button>
              ))}
            </div>
          }
        >
          {!d ? (
            <SectionSkeleton height={260} />
          ) : !d.hasFinanceData ? (
            <NoData
              title="Ainda não existem lançamentos financeiros no período."
              description="Registre receitas e despesas em Financeiro → Lançamentos para acompanhar a evolução."
              action={
                <Link to="/financeiro/$" params={{ _splat: "lancamentos" }} className="text-xs font-medium text-primary underline">
                  Ir para lançamentos
                </Link>
              }
            />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              {serie === "mrr" ? (
                <LineChart data={d.series.map((s) => ({ ...s, label: monthLabel(s.month), mrr: d.kpis.mrr.value }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis tickFormatter={(v) => brlShort(Number(v))} tickLine={false} axisLine={false} fontSize={11} width={70} />
                  <RTooltip formatter={(v: any) => brl(Number(v))} />
                  <Line type="monotone" dataKey="mrr" name="MRR" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                </LineChart>
              ) : serie === "result" ? (
                <BarChart data={d.series.map((s) => ({ ...s, label: monthLabel(s.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis tickFormatter={(v) => brlShort(Number(v))} tickLine={false} axisLine={false} fontSize={11} width={70} />
                  <RTooltip formatter={(v: any, n: any) => [brl(Number(v)), n === "result" ? "Resultado" : n]} />
                  <Bar dataKey="result" name="Resultado" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={d.series.map((s) => ({ ...s, label: monthLabel(s.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis tickFormatter={(v) => brlShort(Number(v))} tickLine={false} axisLine={false} fontSize={11} width={70} />
                  <RTooltip
                    formatter={(v: any, n: any) => [brl(Number(v)), n === "revenue" ? "Receita" : n === "expenses" ? "Despesas" : "Resultado"]}
                  />
                  <Area type="monotone" dataKey="revenue" name="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.12} strokeWidth={2} />
                  <Area type="monotone" dataKey="expenses" name="expenses" stroke="#dc2626" fill="#dc2626" fillOpacity={0.06} strokeWidth={1.5} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          )}
        </SectionCard>

        <div className="space-y-4">
          <SectionCard title="Recorrente vs. pontual" description="Composição da receita recebida no período.">
            {!d ? (
              <SectionSkeleton height={120} />
            ) : (
              <ShareBars
                rows={[
                  {
                    name: "Recorrente",
                    value: d.revenueMix.recurring,
                    share: d.kpis.revenue.value ? (d.revenueMix.recurring / d.kpis.revenue.value) * 100 : 0,
                  },
                  {
                    name: "Pontual",
                    value: d.revenueMix.oneOff,
                    share: d.kpis.revenue.value ? (d.revenueMix.oneOff / d.kpis.revenue.value) * 100 : 0,
                  },
                ]}
              />
            )}
          </SectionCard>
          <SectionCard title="Composição da receita" description="Por categoria dos lançamentos.">
            {!d ? <SectionSkeleton height={140} /> : <ShareBars rows={d.composition.slice(0, 6)} />}
          </SectionCard>
        </div>
      </div>

      {/* 3. Crescimento da carteira */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SectionCard className="lg:col-span-2" title="Crescimento da carteira" description="Novos clientes, encerramentos e saldo líquido.">
          {!d ? (
            <SectionSkeleton height={220} />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap gap-4 text-sm">
                <span className="text-emerald-600">+{d.growth.newClients} novos</span>
                <span className="text-red-600">-{d.growth.endedClients} encerrados</span>
                <span className="font-medium">= {d.growth.net >= 0 ? "+" : ""}{d.growth.net} líquido</span>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={d.growth.clientsByMonth.map((c) => ({ ...c, label: monthLabel(c.month) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} width={30} />
                  <RTooltip formatter={(v: any) => [`${v} clientes`, "Base ativa"]} />
                  <Bar dataKey="count" name="Clientes" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </>
          )}
        </SectionCard>

        <SectionCard title="Movimentação de MRR" description="Recorrência adicionada e perdida no período.">
          {!d ? (
            <SectionSkeleton height={180} />
          ) : (
            <ul className="space-y-3 text-sm">
              <li className="flex items-center justify-between">
                <span className="text-muted-foreground">Novo MRR</span>
                <span className="font-medium text-emerald-600">{brl(d.growth.newMrr)}</span>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-muted-foreground">MRR perdido</span>
                <span className="font-medium text-red-600">{brl(d.growth.lostMrr)}</span>
              </li>
              <li className="flex items-center justify-between border-t border-border pt-3">
                <span className="font-medium">Net New MRR</span>
                <span className="text-lg font-semibold">{brl(d.growth.netNewMrr)}</span>
              </li>
            </ul>
          )}
        </SectionCard>
      </div>

      {/* 4. Operação + concentração + metas */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SectionCard title="Saúde da operação" description="Dados dos projetos e tarefas em andamento.">
          {!d ? (
            <SectionSkeleton height={200} />
          ) : (
            <div className="space-y-3 text-sm">
              <Row label={`${d.operation.activeProjects} projetos ativos`} value={`${d.operation.lateProjects} atrasados`} to="/projetos" danger={d.operation.lateProjects > 0} />
              <Row label={`${d.operation.openTasks} tarefas abertas`} value={`${d.operation.lateTasks} atrasadas`} to="/tarefas" danger={d.operation.lateTasks > 0} />
              <Row label={`${d.operation.criticalClients} clientes com pendências`} value="Ver operação" to="/clientes" />
              <div className="border-t border-border pt-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Gargalos por status</p>
                {d.operation.bottlenecks.length ? (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {d.operation.bottlenecks.map((b) => (
                      <li key={b.status} className="flex justify-between">
                        <span className="capitalize">{String(b.status).replace(/_/g, " ")}</span>
                        <span>{b.count} itens</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">Sem projetos em andamento.</p>
                )}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Concentração de receita" description="Peso dos maiores clientes na receita do período.">
          {!d ? (
            <SectionSkeleton height={200} />
          ) : d.topClients.length ? (
            <>
              <p className="mb-3 text-sm">
                Top {d.topClients.length} clientes representam <strong>{pct(d.concentration, 0)}</strong> da receita.
              </p>
              <ShareBars rows={d.topClients.map((c) => ({ name: c.name, value: c.value, share: c.share }))} />
            </>
          ) : (
            <NoData title="Sem receita vinculada a clientes no período." />
          )}
        </SectionCard>

        <SectionCard title="Metas do mês" description="Configuradas em Financeiro → Overview.">
          {!d ? (
            <SectionSkeleton height={200} />
          ) : d.goal && (d.goal.revenueGoal || d.goal.mrrGoal) ? (
            <div className="space-y-4">
              {d.goal.revenueGoal ? <GoalBar label="Meta de receita" current={d.kpis.revenue.value} goal={d.goal.revenueGoal} /> : null}
              {d.goal.mrrGoal ? <GoalBar label="Meta de MRR" current={d.kpis.mrr.value} goal={d.goal.mrrGoal} /> : null}
            </div>
          ) : (
            <NoData
              title="Nenhuma meta definida para este mês."
              description="Defina metas de receita e MRR no Overview financeiro."
              action={
                <Link to="/financeiro/$" params={{ _splat: "overview" }} className="text-xs font-medium text-primary underline">
                  Definir metas
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </AppShell>
  );
}

function Row({ label, value, to, danger }: { label: string; value: string; to: string; danger?: boolean }) {
  return (
    <Link to={to} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 transition hover:border-primary/40">
      <span>{label}</span>
      <span className={danger ? "text-xs font-medium text-red-600" : "text-xs text-muted-foreground"}>{value}</span>
    </Link>
  );
}

function AttentionItem({ to, label, sub, tone }: { to: string; label: string; sub: string; tone: "danger" | "warn" }) {
  return (
    <Link
      to={to}
      className={`rounded-lg border px-3 py-2.5 transition hover:shadow-sm ${tone === "danger" ? "border-red-200 bg-red-50/50" : "border-amber-200 bg-amber-50/40"}`}
    >
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
    </Link>
  );
}

function GoalBar({ label, current, goal }: { label: string; current: number; goal: number }) {
  const share = goal ? Math.min(100, (current / goal) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{pct(share, 0)}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {brl(current)} de {brl(goal)}
      </p>
    </div>
  );
}
