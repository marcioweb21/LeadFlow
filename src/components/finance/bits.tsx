import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, Info, RefreshCw } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { brl, brlShort, pct } from "@/lib/finance/calc";
import { cn } from "@/lib/utils";

export { brl, brlShort, pct };

export function Hint({ text }: { text: string }) {
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" aria-label={text} className="text-muted-foreground/70 transition hover:text-foreground">
            <Info className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-[240px] text-xs">{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function Variation({ value, suffix = "vs. período anterior" }: { value: number | null | undefined; suffix?: string }) {
  if (value === null || value === undefined || !isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium", up ? "text-emerald-600" : "text-red-600")}>
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {pct(Math.abs(value))}
      <span className="font-normal text-muted-foreground">{suffix}</span>
    </span>
  );
}

export function MetricCard({
  label,
  value,
  fullValue,
  hint,
  variation,
  lines,
  to,
  tone = "default",
}: {
  label: string;
  value: string;
  fullValue?: string;
  hint?: string;
  variation?: number | null;
  lines?: ReactNode;
  to?: string;
  tone?: "default" | "danger" | "warn" | "ok";
}) {
  const body = (
    <div
      className={cn(
        "card-soft flex h-full flex-col gap-1.5 p-4 transition",
        to && "hover:border-primary/40 hover:shadow-sm",
        tone === "danger" && "border-red-200",
        tone === "warn" && "border-amber-200",
        tone === "ok" && "border-emerald-200",
      )}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        {hint ? <Hint text={hint} /> : null}
      </div>
      <p className="text-2xl font-semibold tracking-tight" title={fullValue ?? value}>
        {value}
      </p>
      {variation !== undefined ? <Variation value={variation} /> : null}
      {lines ? <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">{lines}</div> : null}
    </div>
  );
  return to ? (
    <Link to={to} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card-soft p-5", className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function PeriodFilter({
  options,
  value,
  onChange,
  custom,
  onCustom,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
  custom?: { from: string; to: string };
  onCustom?: (range: { from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition",
              value === o.key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {value === "custom" && custom && onCustom ? (
        <div className="flex items-center gap-1 text-xs">
          <input
            type="date"
            aria-label="Data inicial"
            value={custom.from}
            onChange={(e) => onCustom({ ...custom, from: e.target.value })}
            className="rounded-md border border-border bg-card px-2 py-1"
          />
          <span className="text-muted-foreground">até</span>
          <input
            type="date"
            aria-label="Data final"
            value={custom.to}
            onChange={(e) => onCustom({ ...custom, to: e.target.value })}
            className="rounded-md border border-border bg-card px-2 py-1"
          />
        </div>
      ) : null}
    </div>
  );
}

export function SectionSkeleton({ height = 180 }: { height?: number }) {
  return <Skeleton className="w-full rounded-xl" style={{ height }} />;
}

export function SectionError({ message = "Não foi possível carregar este indicador.", onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
      <p>{message}</p>
      {onRetry ? (
        <Button size="sm" variant="outline" onClick={onRetry}>
          <RefreshCw className="mr-2 h-3.5 w-3.5" /> Tentar novamente
        </Button>
      ) : null}
    </div>
  );
}

export function NoData({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/20 p-6 text-center">
      <p className="text-sm font-medium">{title}</p>
      {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-3 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** Barras horizontais — mais legíveis que pizza para distribuições. */
export function ShareBars({ rows, emptyLabel = "Sem dados no período." }: { rows: { name: string; value: number; share: number }[]; emptyLabel?: string }) {
  if (!rows.length) return <p className="text-xs text-muted-foreground">{emptyLabel}</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium">{r.name}</span>
            <span className="text-muted-foreground" title={brl(r.value)}>
              {brlShort(r.value)} · {pct(r.share, 0)}
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, r.share)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function StatusPill({ status, overdue }: { status: string; overdue?: boolean }) {
  const map: Record<string, { label: string; className: string }> = {
    paid: { label: "Pago", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    pending: { label: "Pendente", className: "bg-amber-50 text-amber-700 border-amber-200" },
    awaiting_approval: { label: "Em aprovação", className: "bg-sky-50 text-sky-700 border-sky-200" },
    cancelled: { label: "Cancelado", className: "bg-muted text-muted-foreground border-border" },
    overdue: { label: "Atrasado", className: "bg-red-50 text-red-700 border-red-200" },
  };
  const key = overdue && status === "pending" ? "overdue" : status;
  const item = map[key] ?? map["pending"]!;
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", item.className)}>{item.label}</span>;
}

export function RiskPill({ level, label }: { level: string; label: string }) {
  const cls =
    level === "high"
      ? "bg-red-50 text-red-700 border-red-200"
      : level === "medium"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-emerald-50 text-emerald-700 border-emerald-200";
  return <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium", cls)}>{label}</span>;
}
