import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { TrendingDown } from "lucide-react";
import { getFormAnalyticsReport } from "@/lib/form-analytics.functions";
import { cn } from "@/lib/utils";

const PRESETS = [
  { key: "today", label: "Hoje", days: 0 },
  { key: "yesterday", label: "Ontem", days: 1 },
  { key: "7", label: "7 dias", days: 7 },
  { key: "30", label: "30 dias", days: 30 },
  { key: "90", label: "90 dias", days: 90 },
  { key: "custom", label: "Personalizado", days: -1 },
] as const;

function rangeFor(preset: string, customFrom: string, customTo: string) {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === "today") return { from: startOfToday.toISOString(), to: endOfToday.toISOString() };
  if (preset === "yesterday") {
    const from = new Date(startOfToday.getTime() - 86400000);
    return { from: from.toISOString(), to: new Date(startOfToday.getTime() - 1).toISOString() };
  }
  if (preset === "custom" && customFrom && customTo) {
    return { from: new Date(`${customFrom}T00:00:00`).toISOString(), to: new Date(`${customTo}T23:59:59`).toISOString() };
  }
  const days = Number(preset) || 30;
  return { from: new Date(startOfToday.getTime() - (days - 1) * 86400000).toISOString(), to: endOfToday.toISOString() };
}

const fmtDuration = (seconds: number) => (seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`);

function Delta({ current, previous, unit }: { current: number; previous: number | undefined; unit?: "pp" | "%" }) {
  if (previous === undefined) return null;
  const diff = unit === "pp" ? Math.round((current - previous) * 10) / 10 : previous === 0 ? (current > 0 ? 100 : 0) : Math.round(((current - previous) / previous) * 1000) / 10;
  const positive = diff >= 0;
  return (
    <p className={cn("mt-1 text-xs font-medium", positive ? "text-emerald-600" : "text-destructive")}>
      {previous} → {current} · {positive ? "+" : ""}
      {diff}
      {unit === "pp" ? " p.p." : "%"}
    </p>
  );
}

export function FormAnalyticsPanel({ formId }: { formId: string }) {
  const [preset, setPreset] = useState<string>("30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [compare, setCompare] = useState(true);
  const range = useMemo(() => rangeFor(preset, customFrom, customTo), [preset, customFrom, customTo]);

  const fetchReport = useServerFn(getFormAnalyticsReport);
  const { data, isLoading } = useQuery({
    queryKey: ["form-analytics", formId, range.from, range.to, compare],
    queryFn: () => fetchReport({ data: { formId, from: range.from, to: range.to, compare } }),
  });

  const worstStep = useMemo(() => {
    if (!data?.steps?.length) return null;
    return [...data.steps].sort((a, b) => b.dropped - a.dropped)[0] ?? null;
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            onClick={() => setPreset(p.key === "7" || p.key === "30" || p.key === "90" ? p.key : p.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              preset === p.key ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted",
            )}
          >
            {p.label}
          </button>
        ))}
        {preset === "custom" && (
          <>
            <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs" />
            <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs" />
          </>
        )}
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} />
          Comparar com período anterior
        </label>
      </div>

      {isLoading || !data ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: "Visualizações", value: data.kpis.views, prev: data.previous?.views },
              { label: "Inícios", value: data.kpis.starts, prev: data.previous?.starts },
              { label: "Envios", value: data.kpis.submits, prev: data.previous?.submits },
              { label: "Leads", value: data.kpis.leads, prev: data.previous?.leads },
            ].map((k) => (
              <div key={k.label} className="card-soft p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{k.value.toLocaleString("pt-BR")}</p>
                <Delta current={k.value} previous={k.prev} />
              </div>
            ))}
            {[
              { label: "Taxa de início", value: data.kpis.startRate, prev: data.previous?.startRate },
              { label: "Taxa de conclusão", value: data.kpis.completionRate, prev: data.previous?.completionRate },
              { label: "Taxa de abandono", value: data.kpis.abandonRate, prev: data.previous?.abandonRate },
            ].map((k) => (
              <div key={k.label} className="card-soft p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{k.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{k.value}%</p>
                <Delta current={k.value} previous={k.prev} unit="pp" />
              </div>
            ))}
            <div className="card-soft p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Tempo médio</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{fmtDuration(data.kpis.avgSeconds)}</p>
              <p className="mt-1 text-xs text-muted-foreground">até concluir</p>
            </div>
          </div>

          <div className="card-soft p-5">
            <h3 className="text-sm font-semibold">Funil do formulário</h3>
            <div className="mt-4 space-y-2">
              {data.funnel.map((row, i) => {
                const prev = data.funnel[i - 1];
                const drop = prev && prev.value > 0 ? Math.round(((prev.value - row.value) / prev.value) * 1000) / 10 : 0;
                const biggest = drop > 0 && drop === Math.max(...data.funnel.map((r, j) => {
                  const p = data.funnel[j - 1];
                  return p && p.value > 0 ? Math.round(((p.value - r.value) / p.value) * 1000) / 10 : 0;
                }));
                return (
                  <div key={`${row.label}-${i}`} className="flex items-center gap-3">
                    <span className="w-44 shrink-0 truncate text-xs text-muted-foreground" title={row.label}>{row.label}</span>
                    <div className="h-6 flex-1 rounded-md bg-muted">
                      <div
                        className={cn("flex h-6 items-center justify-end rounded-md px-2 text-xs font-medium text-primary-foreground", biggest ? "bg-destructive" : "bg-primary")}
                        style={{ width: `${Math.max(6, row.percent)}%` }}
                      >
                        {row.value} · {row.percent}%
                      </div>
                    </div>
                    <span className={cn("w-24 shrink-0 text-right text-xs", biggest ? "font-semibold text-destructive" : "text-muted-foreground")}>
                      {i > 0 ? `-${drop}%` : ""}
                    </span>
                  </div>
                );
              })}
            </div>
            {worstStep && worstStep.dropped > 0 && (
              <p className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <TrendingDown className="h-4 w-4" /> Maior abandono na etapa {worstStep.number} — {worstStep.name} ({worstStep.dropped} pessoas, {worstStep.dropRate}%)
              </p>
            )}
          </div>

          <div className="card-soft p-5">
            <h3 className="text-sm font-semibold">Abandono por etapa</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2">Etapa</th>
                    <th className="py-2 text-right">Entraram</th>
                    <th className="py-2 text-right">Avançaram</th>
                    <th className="py-2 text-right">Abandonaram</th>
                    <th className="py-2 text-right">Taxa</th>
                  </tr>
                </thead>
                <tbody>
                  {data.steps.length === 0 && (
                    <tr><td colSpan={5} className="py-3 text-xs text-muted-foreground">Sem dados no período.</td></tr>
                  )}
                  {data.steps.map((s) => (
                    <tr key={s.number} className="border-b border-border/60 last:border-0">
                      <td className="py-2">{s.number}. {s.name}</td>
                      <td className="py-2 text-right tabular-nums">{s.entered}</td>
                      <td className="py-2 text-right tabular-nums">{s.advanced}</td>
                      <td className="py-2 text-right tabular-nums">{s.dropped}</td>
                      <td className={cn("py-2 text-right font-medium tabular-nums", s.dropRate >= 25 && "text-destructive")}>{s.dropRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-soft p-5">
              <h3 className="text-sm font-semibold">Origem dos leads</h3>
              <SourceTable rows={data.sources} first="Origem" />
            </div>
            {data.breakdowns.map((b) => (
              <div key={b.label} className="card-soft p-5">
                <h3 className="text-sm font-semibold">{b.label}</h3>
                <SourceTable rows={b.rows} first={b.label} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function SourceTable({ rows, first }: { rows: { name: string; visits: number; leads: number; rate: number }[]; first: string }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2">{first}</th>
            <th className="py-2 text-right">Visitas</th>
            <th className="py-2 text-right">Leads</th>
            <th className="py-2 text-right">Conversão</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={4} className="py-3 text-xs text-muted-foreground">Sem dados no período.</td></tr>}
          {rows.map((r) => (
            <tr key={r.name} className="border-b border-border/60 last:border-0">
              <td className="py-2 capitalize">{r.name}</td>
              <td className="py-2 text-right tabular-nums">{r.visits}</td>
              <td className="py-2 text-right tabular-nums">{r.leads}</td>
              <td className="py-2 text-right font-medium tabular-nums">{r.rate}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
