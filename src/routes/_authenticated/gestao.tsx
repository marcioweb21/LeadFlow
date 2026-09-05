import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, Sparkles, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, formatCurrency } from "@/components/ui-bits";
import { MetricCard, formatMetric, type MetricView } from "@/components/intelligence/metric-card";
import { getExecutiveDashboard } from "@/lib/intelligence.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/gestao")({
  head: () => ({
    meta: [
      { title: "Visão do Negócio — LeadFlow" },
      {
        name: "description",
        content: "Dashboard executivo com MRR, ARR, margem, churn, LTV, CAC, caixa, saúde financeira e alertas.",
      },
      { property: "og:title", content: "Visão do Negócio" },
      { property: "og:description", content: "MRR, ARR, margem, churn, LTV, CAC, caixa e alertas em tempo real." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BusinessOverviewPage,
});

const KPI_ORDER: { key: string; to?: string }[] = [
  { key: "revenue", to: "/financeiro/lancamentos" },
  { key: "received", to: "/financeiro/a-receber" },
  { key: "mrr", to: "/financeiro/previsao" },
  { key: "arr", to: "/financeiro/previsao" },
  { key: "expenses", to: "/financeiro/despesas" },
  { key: "profit", to: "/financeiro/overview" },
  { key: "margin", to: "/financeiro/rentabilidade" },
  { key: "cash", to: "/financeiro/fluxo-de-caixa" },
  { key: "activeClients", to: "/financeiro/clientes" },
  { key: "customerChurn", to: "/financeiro/churn" },
  { key: "revenueChurn", to: "/financeiro/churn" },
  { key: "ltv", to: "/financeiro/rentabilidade" },
  { key: "cac", to: "/financeiro/inteligencia" },
  { key: "ltvCac" },
  { key: "payback" },
  { key: "delinquency", to: "/financeiro/inadimplencia" },
  { key: "revenueAtRisk", to: "/receita-em-risco" },
  { key: "healthScore" },
];

const SEVERITY_CLASS: Record<string, string> = {
  critical: "bg-destructive/10 text-destructive",
  high: "bg-amber-500/10 text-amber-600",
  medium: "bg-primary/10 text-primary",
  low: "bg-muted text-muted-foreground",
};

function BusinessOverviewPage() {
  const fetchDashboard = useServerFn(getExecutiveDashboard);
  const { data, isLoading } = useQuery({
    queryKey: ["executive-dashboard"],
    queryFn: () => fetchDashboard({ data: {} }),
  });

  const kpis = (data?.kpis ?? {}) as Record<string, MetricView>;

  return (
    <AppShell
      title="Visão do Negócio"
      subtitle="Painel executivo calculado a partir dos dados reais do workspace. Projeções são estimativas."
    >
      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : !data?.hasData ? (
        <EmptyState
          title="Sem dados empresariais ainda"
          description="Cadastre clientes, contratos e lançamentos financeiros para ver os indicadores reais aqui."
        />
      ) : (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold">Saúde da empresa</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {KPI_ORDER.filter((k) => kpis[k.key]).map((k) => (
                <MetricCard key={k.key} metric={kpis[k.key]!} to={k.to} />
              ))}
            </div>
            {data.ltvCacStatus && (
              <p className="text-xs text-muted-foreground">
                Classificação LTV:CAC — <span className="font-medium text-foreground">{data.ltvCacStatus}</span>
              </p>
            )}
          </section>

          <section className="grid gap-6 xl:grid-cols-3">
            <div className="card-soft p-5 xl:col-span-2">
              <p className="mb-4 text-sm font-semibold">Receita, despesa, lucro e MRR (12 meses)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Legend />
                    <Area name="Receita" type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary)/0.2)" />
                    <Area name="Despesa" type="monotone" dataKey="expense" stroke="hsl(var(--destructive))" fill="hsl(var(--destructive)/0.15)" />
                    <Line name="MRR" type="monotone" dataKey="mrr" stroke="hsl(var(--muted-foreground))" dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Componentes do Health Score</p>
              <ul className="space-y-3">
                {data.healthComponents.map((c) => (
                  <li key={c.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span>{c.label}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {c.score === null ? "Dados insuficientes" : `${c.score}/100`}
                      </span>
                    </div>
                    <Progress value={c.score ?? 0} className="h-1.5" />
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-3">
            <div className="card-soft p-5">
              <p className="mb-3 text-sm font-semibold">Movimentação de MRR</p>
              <dl className="space-y-2 text-sm">
                <Row label="MRR novo" value={formatCurrency(data.mrrMovements.newMrr)} />
                <Row label="MRR perdido (churn)" value={formatCurrency(data.mrrMovements.churnedMrr)} />
                <Row label="MRR líquido no mês" value={formatCurrency(data.mrrMovements.netMrr)} />
                <Row label="Expansion MRR" value="Dados insuficientes" muted />
                <Row label="Contraction MRR" value="Dados insuficientes" muted />
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">{data.mrrMovements.note}</p>
            </div>

            <div className="card-soft p-5">
              <p className="mb-3 text-sm font-semibold">Break-even mensal</p>
              <p className="text-2xl font-semibold tabular-nums">
                {data.breakEven.requiredRevenue === null
                  ? "Dados insuficientes"
                  : formatCurrency(data.breakEven.requiredRevenue)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Custos fixos {formatCurrency(data.breakEven.fixedCosts)} ÷ margem{" "}
                {data.breakEven.marginPct === null ? "—" : `${data.breakEven.marginPct.toFixed(1)}%`}. Estimativa com
                base nas despesas recorrentes do mês.
              </p>
            </div>

            <div className="card-soft p-5">
              <p className="mb-3 text-sm font-semibold">Concentração de receita (12 meses)</p>
              <dl className="space-y-2 text-sm">
                <Row label="Top 1" value={pctLabel(data.concentration.top1)} />
                <Row label="Top 5" value={pctLabel(data.concentration.top5)} />
                <Row label="Top 10" value={pctLabel(data.concentration.top10)} />
              </dl>
              <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                {data.concentration.clients.slice(0, 3).map((c) => (
                  <li key={c.id} className="flex justify-between gap-2">
                    <span className="truncate">{c.name}</span>
                    <span className="tabular-nums">{c.share.toFixed(1)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {data.goals.length > 0 && (
            <section className="card-soft p-5">
              <p className="mb-4 text-sm font-semibold">Metas do mês</p>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.goals.map((g) => (
                  <div key={g.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">{g.label}</span>
                      <span className="tabular-nums text-muted-foreground">{g.pct.toFixed(0)}%</span>
                    </div>
                    <Progress value={Math.min(100, g.pct)} className="h-1.5" />
                    <p className="text-xs text-muted-foreground">
                      Realizado {g.key === "margin" ? `${g.current.toFixed(1)}%` : formatCurrency(g.current)} de{" "}
                      {g.key === "margin" ? `${g.target.toFixed(1)}%` : formatCurrency(g.target)} · projetado{" "}
                      {g.key === "margin" ? `${g.projected.toFixed(1)}%` : formatCurrency(g.projected)}
                    </p>
                  </div>
                ))}
              </div>
              <Link to="/financeiro/$" params={{ _splat: "metas" }} className="mt-4 inline-block text-xs font-medium text-primary">
                Configurar metas
              </Link>
            </section>
          )}

          <section className="grid gap-6 xl:grid-cols-3">
            <Panel title="Principais alertas" icon={<AlertTriangle className="h-4 w-4" />} to="/sos">
              {data.alerts.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum alerta em aberto.</p>
              ) : (
                <ul className="space-y-2">
                  {data.alerts.map((a: any) => (
                    <li key={a.id} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium">{a.title}</p>
                        <span className={cn("rounded-full px-2 py-0.5 text-[11px]", SEVERITY_CLASS[a.severity] ?? SEVERITY_CLASS['low'])}>
                          {a.category}
                        </span>
                      </div>
                      {a.impact_value != null && (
                        <p className="mt-1 text-xs text-muted-foreground">Impacto {formatCurrency(Number(a.impact_value))}</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Oportunidades" icon={<Sparkles className="h-4 w-4" />}>
              {data.opportunities.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma oportunidade identificada neste momento.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {data.opportunities.map((o) => (
                    <li key={o.title}>
                      <p className="font-medium">{o.title}</p>
                      <p className="text-xs text-muted-foreground">{o.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel title="Riscos" icon={<ShieldAlert className="h-4 w-4" />} to="/receita-em-risco">
              {data.risks.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum risco relevante detectado.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {data.risks.map((r) => (
                    <li key={r.title}>
                      <p className="font-medium">{r.title}</p>
                      <p className="text-xs text-muted-foreground">{r.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </section>

          <section className="card-soft p-5">
            <p className="mb-4 text-sm font-semibold">Crescimento mês a mês</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.series}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  <Bar name="Lucro" dataKey="profit" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}

function pctLabel(v: number | null) {
  return v === null ? "Dados insuficientes" : formatMetric(v, "percent");
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("tabular-nums font-medium", muted && "text-xs font-normal text-muted-foreground")}>{value}</dd>
    </div>
  );
}

function Panel({
  title,
  icon,
  to,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  to?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card-soft p-5">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold">
          {icon} {title}
        </p>
        {to && (
          <Link to={to as never} className="text-xs font-medium text-primary">
            Ver tudo
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}
