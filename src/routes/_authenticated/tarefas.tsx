import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { EmptyState, PriorityBadge, formatDateTime } from "@/components/ui-bits";
import { listTasks, completeTask, snoozeTask } from "@/lib/crm.functions";
import { getPriority, PRIORITY_META } from "@/lib/pipeline-config";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas do SDR — Operação Comercial" },
      { name: "description", content: "Fila priorizada de ações do SDR: atrasadas, para agora e para hoje, com um clique para concluir." },
      { property: "og:title", content: "Tarefas do SDR" },
      { property: "og:description", content: "Fila priorizada de ações comerciais do dia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TasksPage,
});

const SCOPES = [
  { key: "open", label: "Todas abertas" },
  { key: "mine", label: "Minhas" },
  { key: "done", label: "Concluídas" },
];

function TasksPage() {
  const [scope, setScope] = useState("open");
  const queryClient = useQueryClient();
  const fetchTasks = useServerFn(listTasks);
  const complete = useServerFn(completeTask);
  const snooze = useServerFn(snoozeTask);

  const { data, isLoading } = useQuery({ queryKey: ["tasks", scope], queryFn: () => fetchTasks({ data: { scope } }) });

  const completeMutation = useMutation({
    mutationFn: (id: string) => complete({ data: { id } }),
    onSuccess: () => {
      toast.success("Ação concluída");
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const snoozeMutation = useMutation({
    mutationFn: (id: string) => snooze({ data: { id, hours: 2 } }),
    onSuccess: () => {
      toast.success("Adiada por 2 horas");
      queryClient.invalidateQueries();
    },
  });

  const sorted = [...(data ?? [])].sort(
    (a, b) => PRIORITY_META[getPriority(a.due_at)].rank - PRIORITY_META[getPriority(b.due_at)].rank,
  );

  return (
    <AppShell title="Tarefas do SDR" subtitle="A fila do dia, ordenada por urgência real.">
      <div className="mb-4 flex rounded-lg border border-border bg-card p-1">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            onClick={() => setScope(s.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              scope === s.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando tarefas…</p>
      ) : sorted.length === 0 ? (
        <EmptyState title="Nada na fila" description="Sem ações pendentes neste filtro." />
      ) : (
        <div className="card-soft divide-y divide-border">
          {sorted.map((task) => {
            const lead = task.leads as { id: string; name: string; company: string | null } | null;
            return (
              <div key={task.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {lead ? `${lead.name}${lead.company ? " · " + lead.company : ""}` : "Sem lead"} · {formatDateTime(task.due_at)}
                  </p>
                </div>
                <PriorityBadge dueAt={task.due_at} />
                {lead && (
                  <Link to="/leads" search={{ lead: lead.id }}>
                    <Button size="sm" variant="ghost">Abrir</Button>
                  </Link>
                )}
                {task.status === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => snoozeMutation.mutate(task.id)}>+2h</Button>
                    <Button size="sm" onClick={() => completeMutation.mutate(task.id)}>Concluir</Button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
