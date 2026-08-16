import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  TrendingDown,
  TrendingUp,
  Minus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCurrency } from "@/components/ui-bits";
import { cn } from "@/lib/utils";

/* ---------------------------------- base --------------------------------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-xl border border-border bg-card p-4 sm:p-5", className)}>{children}</section>;
}

export function CardTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold leading-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Hint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={text} className="text-muted-foreground/70 transition-colors hover:text-foreground">
          <Info className="h-3.5 w-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-[240px] text-xs">{text}</TooltipContent>
    </Tooltip>
  );
}

export function WidgetError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2 py-6 text-sm text-muted-foreground">
      <span className="inline-flex items-center gap-2 text-foreground">
        <AlertTriangle className="h-4 w-4 text-amber-500" /> {message}
      </span>
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
    </div>
  );
}

export function BlockSkeleton({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}

/* ----------------------------------- KPI ---------------------------------- */

export function KpiCard({ label, value, delta }: { label: string; value: string | number; delta: number | null }) {
  const dir = delta === null || Math.abs(delta) < 0.05 ? "flat" : delta > 0 ? "up" : "down";
  const Icon = dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : Minus;
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tabular-nums leading-none">{value}</p>
      <p
        className={cn(
          "mt-2 flex items-center gap-1 text-xs",
          dir === "up" && "text-emerald-600",
          dir === "down" && "text-rose-600",
          dir === "flat" && "text-muted-foreground",
        )}
      >
        <Icon className="h-3.5 w-3.5" />
        <span className="tabular-nums">
          {delta === null ? "—" : `${delta > 0 ? "+" : ""}${delta.toFixed(delta % 1 === 0 ? 0 : 1).replace(".", ",")}%`}
        </span>
        <span className="text-muted-foreground">vs. período anterior</span>
      </p>
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-3.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-2.5 h-6 w-14" />
      <Skeleton className="mt-3 h-3 w-32" />
    </div>
  );
}

/* -------------------------------- prioridades ------------------------------ */

export type PriorityItemData = {
  id: string;
  leadId: string;
  name: string;
  company?: string | null;
  action: string;
  when: string | null;
  severity: "overdue" | "now" | "today" | "next";
  note?: string | null;
};

const SEVERITY: Record<PriorityItemData["severity"], { dot: string; label: string; text: string }> = {
  overdue: { dot: "bg-rose-500", label: "Atrasado", text: "text-rose-600" },
  now: { dot: "bg-orange-500", label: "Agora", text: "text-orange-600" },
  today: { dot: "bg-amber-500", label: "Hoje", text: "text-amber-600" },
  next: { dot: "bg-muted-foreground/40", label: "Próximo", text: "text-muted-foreground" },
};

export function PriorityRow({ item }: { item: PriorityItemData }) {
  const s = SEVERITY[item.severity];
  return (
    <li className="flex flex-col gap-2 rounded-lg px-2 py-3 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:gap-3">
      <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full sm:mt-0", s.dot)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.name}</p>
        {item.company && <p className="truncate text-xs text-muted-foreground">{item.company}</p>}
      </div>
      <div className="min-w-0 sm:flex-1">
        <p className="truncate text-sm">{item.action}</p>
        <p className="truncate text-xs text-muted-foreground">
          {item.when}
          {item.note ? ` · ` : ""}
          {item.note && <span className={s.text}>{item.note}</span>}
        </p>
      </div>
      <Link to="/leads" search={{ lead: item.leadId }} className="shrink-0">
        <Button size="sm" variant="ghost" className="gap-1 text-xs">
          Abrir lead <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </li>
  );
}

export function PrioritiesEmpty() {
  return (
    <div className="flex flex-col items-center gap-1 py-10 text-center">
      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
      <p className="text-sm font-medium">Tudo em dia</p>
      <p className="text-xs text-muted-foreground">Nenhuma ação comercial exige sua atenção agora.</p>
    </div>
  );
}

/* ---------------------------------- agenda -------------------------------- */

export type AgendaItemData = {
  id: string;
  time: string;
  title: string;
  who: string;
  status?: string | null;
  highlight?: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  completed: "Realizada",
  no_show: "No-show",
  cancelled: "Cancelada",
};

export function AgendaRow({ item }: { item: AgendaItemData }) {
  return (
    <li className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/50">
      <span className="w-12 shrink-0 text-sm font-medium tabular-nums">{item.time}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm">{item.title}</p>
        <p className="truncate text-xs text-muted-foreground">{item.who}</p>
      </div>
      <div className="shrink-0 text-right">
        {item.highlight && <span className="block text-[11px] font-medium text-orange-600">{item.highlight}</span>}
        {item.status && <span className="text-[11px] text-muted-foreground">{STATUS_LABEL[item.status] ?? item.status}</span>}
      </div>
    </li>
  );
}

export function AgendaEmpty() {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      <CalendarDays className="h-5 w-5 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Nenhuma reunião agendada para hoje.</p>
      <Link to="/agendamentos">
        <Button size="sm" variant="outline" className="gap-1">
          <CalendarClock className="h-3.5 w-3.5" /> Novo agendamento
        </Button>
      </Link>
    </div>
  );
}

/* ----------------------------------- funil -------------------------------- */

export function FunnelStep({
  label,
  value,
  base,
  conversion,
  to,
}: {
  label: string;
  value: number;
  base: number;
  conversion: string | null;
  to?: { search: Record<string, unknown> } | null;
}) {
  const pct = base > 0 ? (value / base) * 100 : 0;
  const body = (
    <div className="w-full">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums text-foreground">{value}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.max(value > 0 ? 3 : 0, pct)}%` }} />
      </div>
      {conversion && <p className="mt-1 text-[11px] text-muted-foreground">↓ {conversion} de conversão</p>}
    </div>
  );
  if (!to) return <div className="py-1">{body}</div>;
  return (
    <Link to="/pipeline" className="block rounded-md py-1 transition-colors hover:bg-muted/50">
      {body}
    </Link>
  );
}

/* ------------------------------- performance ------------------------------ */

export function RateRow({ label, pct, hint }: { label: string; pct: number; hint: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          {label} <Hint text={hint} />
        </span>
        <span className="font-medium tabular-nums text-foreground">{pct}%</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

export function TicketRow({ value, hint }: { value: number; hint: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-t border-border pt-3 text-xs">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        Ticket médio <Hint text={hint} />
      </span>
      <span className="text-sm font-semibold tabular-nums">{formatCurrency(value)}</span>
    </div>
  );
}

/* --------------------------------- origens -------------------------------- */

export function SourceRow({ name, value, total }: { name: string; value: number; total: number }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate text-muted-foreground">{name}</span>
        <span className="tabular-nums text-foreground">
          <span className="font-medium">{value}</span> <span className="text-muted-foreground">· {pct}%</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary/60" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function LiveDot({ label = "Dados ao vivo" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> {label}
    </span>
  );
}

export function PeriodFilter({ days, onChange }: { days: number; onChange: (d: number) => void }) {
  const periods = [
    { label: "Hoje", days: 1 },
    { label: "7 dias", days: 7 },
    { label: "30 dias", days: 30 },
    { label: "90 dias", days: 90 },
  ];
  return (
    <div className="flex rounded-lg border border-border bg-card p-0.5">
      {periods.map((p) => (
        <button
          key={p.days}
          type="button"
          onClick={() => onChange(p.days)}
          aria-pressed={days === p.days}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            days === p.days ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

export const ClockIcon = Clock;
