import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import { ErrorBlock, FilterTabs, TableSkeleton, useDebounced } from "@/components/ops-bits";
import { TaskDrawer, TaskRow } from "@/components/task-drawer";
import { listOpsTasks } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/tarefas")({
  head: () => ({
    meta: [
      { title: "Tarefas — LeadFlow" },
      { name: "description", content: "Fila única de tarefas comerciais e operacionais, com cliente, projeto e prazo." },
      { property: "og:title", content: "Tarefas — LeadFlow" },
      { property: "og:description", content: "Fila única de tarefas comerciais e operacionais da agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TasksPage,
});

const SCOPES = [
  { key: "open", label: "Abertas" },
  { key: "today", label: "Hoje" },
  { key: "late", label: "Atrasadas" },
  { key: "mine", label: "Minhas" },
  { key: "done", label: "Concluídas" },
];

function TasksPage() {
  const [scope, setScope] = useState("open");
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const debounced = useDebounced(search);
  const fetchTasks = useServerFn(listOpsTasks);

  const query = useQuery({
    queryKey: ["ops-tasks", scope, debounced, clientId, projectId],
    queryFn: () =>
      fetchTasks({
        data: {
          scope,
          ...(debounced ? { search: debounced } : {}),
          ...(clientId ? { clientId } : {}),
          ...(projectId ? { projectId } : {}),
        },
      }),
  });

  const tasks = query.data?.tasks ?? [];
  const projects = (query.data?.projects ?? []).filter((p: any) => !clientId || p.client_id === clientId);

  return (
    <AppShell
      title="Tarefas"
      subtitle="Fila única de execução: comercial e operação no mesmo lugar."
      actions={
        <Button
          size="sm"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs options={SCOPES} value={scope} onChange={setScope} />
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar tarefa…" className="pl-9" />
        </div>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={clientId}
          onChange={(e) => {
            setClientId(e.target.value);
            setProjectId("");
          }}
        >
          <option value="">Todos os clientes</option>
          {(query.data?.clients ?? []).map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.company || c.name}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
        >
          <option value="">Todos os projetos</option>
          {projects.map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        {query.isLoading ? (
          <TableSkeleton />
        ) : query.isError ? (
          <ErrorBlock message="Não foi possível carregar as tarefas." onRetry={() => query.refetch()} />
        ) : tasks.length === 0 ? (
          <EmptyState title="Nada na fila" description="Sem tarefas neste filtro." />
        ) : (
          <div className="card-soft divide-y divide-border">
            {tasks.map((task: any) => (
              <TaskRow
                key={task.id}
                task={task}
                onEdit={() => {
                  setEditing(task);
                  setOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <TaskDrawer open={open} onOpenChange={setOpen} task={editing} />
    </AppShell>
  );
}
