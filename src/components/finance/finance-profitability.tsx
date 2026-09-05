import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EmptyState, formatCurrency } from "@/components/ui-bits";
import { getProfitability } from "@/lib/intelligence.functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type SortKey = "revenue" | "margin" | "marginPct" | "mrr";

const CLASS_STYLE: Record<string, string> = {
  "Alta rentabilidade": "bg-emerald-500/10 text-emerald-600",
  "Rentável": "bg-primary/10 text-primary",
  "Baixa rentabilidade": "bg-amber-500/10 text-amber-600",
  "Prejuízo": "bg-destructive/10 text-destructive",
  "Sem dados": "bg-muted text-muted-foreground",
};

/** Rentabilidade por cliente e por serviço a partir de receitas e custos reais. */
export function FinanceProfitability() {
  const fetchData = useServerFn(getProfitability);
  const [months, setMonths] = useState(12);
  const [sort, setSort] = useState<SortKey>("margin");
  const { data, isLoading } = useQuery({
    queryKey: ["profitability", months],
    queryFn: () => fetchData({ data: { months } }),
  });

  if (isLoading) return <Skeleton className="h-96 w-full rounded-xl" />;
  if (!data || (data.clients.length === 0 && data.services.length === 0)) {
    return (
      <EmptyState
        title="Sem receitas ou custos lançados"
        description="Lance receitas e despesas vinculadas a clientes e serviços para ver a rentabilidade real."
      />
    );
  }

  const clients = [...data.clients].sort((a, b) => (Number(b[sort] ?? 0) || 0) - (Number(a[sort] ?? 0) || 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">Período:</span>
        {[3, 6, 12, 24].map((m) => (
          <Button key={m} size="sm" variant={months === m ? "default" : "outline"} onClick={() => setMonths(m)}>
            {m} meses
          </Button>
        ))}
        <span className="ml-auto text-muted-foreground">Custos considerados: {data.costScope}</span>
      </div>

      <section className="card-soft overflow-x-auto p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <p className="text-sm font-semibold">Rentabilidade por cliente</p>
          <div className="flex gap-1 text-xs">
            {(["revenue", "margin", "marginPct", "mrr"] as SortKey[]).map((k) => (
              <Button key={k} size="sm" variant={sort === k ? "default" : "ghost"} onClick={() => setSort(k)}>
                {k === "revenue" ? "Receita" : k === "margin" ? "Margem" : k === "marginPct" ? "Margem %" : "MRR"}
              </Button>
            ))}
          </div>
        </div>
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3 text-right">Receita</th>
              <th className="px-4 py-3 text-right">Custos</th>
              <th className="px-4 py-3 text-right">Margem</th>
              <th className="px-4 py-3 text-right">Margem %</th>
              <th className="px-4 py-3 text-right">MRR</th>
              <th className="px-4 py-3">Classificação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {clients.map((c, i) => (
              <tr key={c.id}>
                <td className="px-4 py-3 text-muted-foreground">{i + 1}º</td>
                <td className="px-4 py-3">{c.name}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.revenue)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.cost)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.margin)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {c.marginPct === null ? "—" : `${c.marginPct.toFixed(1)}%`}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(c.mrr)}</td>
                <td className="px-4 py-3">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs", CLASS_STYLE[c.classification])}>
                    {c.classification}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card-soft overflow-x-auto p-0">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold">Rentabilidade por serviço</p>
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Serviço</th>
              <th className="px-4 py-3 text-right">Clientes</th>
              <th className="px-4 py-3 text-right">Receita</th>
              <th className="px-4 py-3 text-right">Custos</th>
              <th className="px-4 py-3 text-right">Margem</th>
              <th className="px-4 py-3 text-right">Margem %</th>
              <th className="px-4 py-3">Classificação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.services.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3">{s.name}</td>
                <td className="px-4 py-3 text-right tabular-nums">{s.clients}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(s.revenue)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(s.cost)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCurrency(s.margin)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {s.marginPct === null ? "—" : `${s.marginPct.toFixed(1)}%`}
                </td>
                <td className="px-4 py-3">
                  <span className={cn("rounded-full px-2 py-0.5 text-xs", CLASS_STYLE[s.classification])}>
                    {s.classification}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
