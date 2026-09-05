import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Vocabulário único de status financeiro usado em todas as telas do módulo. */
export const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  pending: "Pendente",
  approved: "Aprovado",
  paid: "Pago",
  partial: "Parcial",
  overdue: "Vencido",
  cancelled: "Cancelado",
};

const STATUS_CLASS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  pending: "bg-muted text-foreground",
  approved: "bg-primary/10 text-primary",
  paid: "bg-primary/15 text-primary",
  partial: "bg-secondary text-secondary-foreground",
  overdue: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge variant="secondary" className={cn("border-0 font-medium", STATUS_CLASS[status] ?? "bg-muted", className)}>
      {STATUS_LABEL[status] ?? status}
    </Badge>
  );
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value.length <= 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
}

export function LoadingGrid({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={`sk-${i}`} className="h-24 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function Delta({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const positive = value >= 0;
  return (
    <span className={cn("text-xs font-medium", positive ? "text-primary" : "text-destructive")}>
      {positive ? "+" : ""}
      {value.toFixed(1)}% vs período anterior
    </span>
  );
}

export function monthInputRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  return { from: iso(start), to: iso(end) };
}
