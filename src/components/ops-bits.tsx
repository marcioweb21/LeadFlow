import { useState as useStateSafe, useEffect as useEffectSafe } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

/* ---------------------------- Status semânticos --------------------------- */

export const CLIENT_STATUS: Record<string, { label: string; dot: string; text: string }> = {
  onboarding: { label: "Onboarding", dot: "bg-sky-500", text: "text-sky-700" },
  active: { label: "Ativo", dot: "bg-emerald-500", text: "text-emerald-700" },
  attention: { label: "Em atenção", dot: "bg-amber-500", text: "text-amber-700" },
  inactive: { label: "Inativo", dot: "bg-slate-400", text: "text-slate-600" },
  ended: { label: "Encerrado", dot: "bg-slate-400", text: "text-slate-600" },
};

export const PROJECT_STATUS: Record<string, { label: string; dot: string }> = {
  planning: { label: "Planejamento", dot: "bg-slate-400" },
  running: { label: "Em andamento", dot: "bg-blue-500" },
  review: { label: "Em revisão", dot: "bg-amber-500" },
  waiting_client: { label: "Aguardando cliente", dot: "bg-orange-500" },
  done: { label: "Concluído", dot: "bg-emerald-500" },
  paused: { label: "Pausado", dot: "bg-slate-400" },
};

export const PRIORITY_LABEL: Record<string, { label: string; className: string }> = {
  low: { label: "Baixa", className: "text-muted-foreground" },
  medium: { label: "Média", className: "text-muted-foreground" },
  high: { label: "Alta", className: "text-amber-600" },
  urgent: { label: "Urgente", className: "text-destructive" },
};

export function StatusDot({ map, value }: { map: Record<string, { label: string; dot: string }>; value: string }) {
  const meta = map[value] ?? { label: value, dot: "bg-slate-400" };
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-2 py-0.5 text-xs font-medium">
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}

export const ClientStatusBadge = ({ status }: { status: string }) => <StatusDot map={CLIENT_STATUS} value={status} />;
export const ProjectStatusBadge = ({ status }: { status: string }) => <StatusDot map={PROJECT_STATUS} value={status} />;

/* --------------------------------- Datas -------------------------------- */

export function formatDay(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function DateBadge({ value, done }: { value: string | null | undefined; done?: boolean }) {
  if (!value) return <span className="text-xs text-muted-foreground">Sem prazo</span>;
  const date = new Date(value.length === 10 ? `${value}T18:00:00` : value);
  const today = new Date();
  const diffDays = Math.floor((date.setHours(0, 0, 0, 0) - today.setHours(0, 0, 0, 0)) / 86400000);
  const target = new Date(value.length === 10 ? `${value}T18:00:00` : value);
  const late = !done && target.getTime() < Date.now();
  const label =
    diffDays === 0 ? "Hoje" : diffDays === 1 ? "Amanhã" : late ? `Atrasado há ${Math.abs(diffDays)}d` : formatDay(value);
  return <span className={cn("whitespace-nowrap text-xs", late ? "font-medium text-destructive" : "text-muted-foreground")}>{label}</span>;
}

/* -------------------------------- Visuais ------------------------------- */

export function Initials({ name, className }: { name?: string | null; className?: string }) {
  const initials = (name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className={cn(
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function KpiTile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="card-soft px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function FilterTabs({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
            value === o.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="card-soft divide-y divide-border">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-7 w-7 rounded-full" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="ml-auto h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card-soft flex flex-col items-center gap-2 p-6 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-sm font-medium text-primary underline-offset-2 hover:underline">
          Tentar novamente
        </button>
      )}
    </div>
  );
}

export function useDebounced<T>(value: T, delay = 350) {
  const [debounced, setDebounced] = useStateSafe(value);
  useEffectSafe(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
