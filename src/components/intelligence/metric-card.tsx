import { Link } from "@tanstack/react-router";
import { HelpCircle, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatCurrency } from "@/components/ui-bits";
import { cn } from "@/lib/utils";

export type MetricView = {
  value: number | null;
  previous?: number | null | undefined;
  changePct?: number | null | undefined;
  unit: "currency" | "percent" | "number" | "ratio" | "months";
  label: string;
  help: string;
  formula?: string | undefined;
  inputs?: Record<string, number | string | null> | null | undefined;
  reason?: string | undefined;
};

export function formatMetric(value: number | null, unit: MetricView["unit"]) {
  if (value === null) return "Dados insuficientes";
  switch (unit) {
    case "currency":
      return formatCurrency(value);
    case "percent":
      return `${value.toFixed(1)}%`;
    case "ratio":
      return `${value.toFixed(1)}x`;
    case "months":
      return `${value.toFixed(1)} meses`;
    default:
      return new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(value);
  }
}

/**
 * Card de indicador com tendência, explicação e transparência de cálculo.
 * `to` habilita o drill-down até o dado de origem.
 */
export function MetricCard({
  metric,
  to,
  compact = false,
}: {
  metric: MetricView;
  to?: string | undefined;
  compact?: boolean | undefined;
}) {
  const insufficient = metric.value === null;
  const change = metric.changePct ?? null;
  const Trend = change === null ? Minus : change >= 0 ? TrendingUp : TrendingDown;

  const body = (
    <div className={cn("card-soft h-full p-4 transition-colors", to && "hover:border-primary/40")}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{metric.label}</p>
        <Popover>
          <PopoverTrigger
            aria-label={`Como o indicador ${metric.label} é calculado`}
            onClick={(e) => e.preventDefault()}
            className="rounded-full p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 space-y-2 text-xs">
            <p className="font-medium text-foreground">{metric.label}</p>
            <p className="text-muted-foreground">{metric.help}</p>
            {metric.formula && (
              <p className="rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-foreground">{metric.formula}</p>
            )}
            {metric.inputs && Object.keys(metric.inputs).length > 0 && (
              <ul className="space-y-0.5 text-muted-foreground">
                {Object.entries(metric.inputs).map(([k, v]) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span>{k.replace(/_/g, " ")}</span>
                    <span className="tabular-nums text-foreground">{v === null ? "—" : String(v)}</span>
                  </li>
                ))}
              </ul>
            )}
            {metric.reason && <p className="text-muted-foreground">{metric.reason}</p>}
          </PopoverContent>
        </Popover>
      </div>

      <p
        className={cn(
          "mt-2 font-semibold tabular-nums",
          compact ? "text-lg" : "text-2xl",
          insufficient && "text-sm font-normal text-muted-foreground",
        )}
      >
        {formatMetric(metric.value, metric.unit)}
      </p>

      {!insufficient && (
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          <Trend
            className={cn(
              "h-3.5 w-3.5",
              change === null ? "text-muted-foreground" : change >= 0 ? "text-emerald-600" : "text-rose-600",
            )}
          />
          <span
            className={cn(
              "font-medium",
              change === null ? "text-muted-foreground" : change >= 0 ? "text-emerald-600" : "text-rose-600",
            )}
          >
            {change === null ? "sem comparativo" : `${change >= 0 ? "+" : ""}${change.toFixed(1)}% vs período anterior`}
          </span>
        </div>
      )}
    </div>
  );

  if (!to) return body;
  return (
    <Link to={to as never} className="block h-full">
      {body}
    </Link>
  );
}
