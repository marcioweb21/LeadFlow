import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EmptyState } from "@/components/ui-bits";
import { LoadingGrid } from "@/components/finance/shared";
import { formatDateTime } from "@/components/ui-bits";
import { listFinanceTimeline } from "@/lib/finance.functions";

export function FinanceTimeline() {
  const fetchTimeline = useServerFn(listFinanceTimeline);
  const { data, isLoading } = useQuery({ queryKey: ["finance-timeline"], queryFn: () => fetchTimeline({ data: { limit: 80 } }) });

  if (isLoading) return <LoadingGrid rows={2} />;
  const rows = data ?? [];

  return (
    <div className="card-soft p-5">
      <p className="mb-4 text-sm font-semibold">Histórico do workspace</p>
      {rows.length === 0 ? (
        <EmptyState title="Sem histórico" description="Ações financeiras e de gestão registradas aparecem aqui." />
      ) : (
        <ol className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="flex gap-3 rounded-lg border border-border p-3">
              <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <div className="min-w-0">
                <p className="text-sm font-medium">{r.description ?? `${r.entityType} · ${r.eventType}`}</p>
                <p className="text-xs text-muted-foreground">
                  {r.user} · {formatDateTime(r.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
