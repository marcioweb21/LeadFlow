import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Search, MoreHorizontal, Trash2, RotateCcw, CalendarDays, List, LayoutGrid } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TaskDialog } from "@/components/tasks/task-dialog";
import { TaskDetail } from "@/components/tasks/task-detail";
import {
  listTasksBoard,
  setTaskStatus,
  archiveTask,
  deleteTask,
  restoreTask,
  purgeTask,
  duplicateTask,
  type TaskRow,
} from "@/lib/tasks.functions";
import { PRIORITY_UI, STATUS_UI, formatDue, groupTasks, isOverdue } from "@/lib/task-ui";
import { cn } from "@/lib/utils";

type Search = { quick?: string | undefined; task?: string | undefined };

export const Route = createFileRoute("/_authenticated/tarefas")({
  validateSearch: (search: Record<string, unknown>): Search => ({
    quick: typeof search["quick"] === "string" ? (search["quick"] as string) : undefined,
    task: typeof search["task"] === "string" ? (search["task"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Tarefas — Gerenciador central do Lead Flow" },
      { name: "description", content: "Crie, acompanhe e conclua as tarefas da operação comercial: suas, da equipe, atrasadas, concluídas e arquivadas." },
      { property: "og:title", content: "Tarefas — Lead Flow" },
      { property: "og:description", content: "Gerenciador central de tarefas da operação comercial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TasksPage,
});

const QUICK_FILTERS = [
  { key: "all", label: "Todas" },
  { key: "mine", label: "Minhas" },
  { key: "today", label: "Hoje" },
  { key: "overdue", label: "Atrasadas" },
  { key: "upcoming", label: "Próximas" },
  { key: "done", label: "Concluídas" },
  { key: "archived", label: "Arquivadas" },
] as const;

const VIEWS = [
  { key: "list", label: "Lista", icon: List },
  { key: "kanban", label: "Kanban", icon: LayoutGrid },
  { key: "calendar", label: "Calendário", icon: CalendarDays },
] as const;

function TasksPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();

  const [quick, setQuick] = useState<string>(search.quick ?? "all");
  const [view, setView] = useState<string>("list");
  const [term, setTerm] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [showTeam, setShowTeam] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; hard?: boolean } | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const fetchBoard = useServerFn(listTasksBoard);
  const statusFn = useServerFn(setTaskStatus);
  const archiveFn = useServerFn(archiveTask);
  const deleteFn = useServerFn(deleteTask);
  const restoreFn = useServerFn(restoreTask);
  const purgeFn = useServerFn(purgeTask);
  const duplicateFn = useServerFn(duplicateTask);

  const filters = { quick, search: term || undefined, assignee, priority, status };
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["tasks", filters],
    queryFn: () => fetchBoard({ data: filters as any }),
  });

  const tasks = data?.tasks ?? [];
  const counts = data?.counts;
  const perms = data?.perms ?? { isAdmin: false, isManager: false };
  const members = data?.members ?? [];
  const me = data?.me ?? "";

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["home-overview"] });
  };

  const act = <T,>(fn: (input: T) => Promise<unknown>, message: string) =>
    useMutationFactory(fn, message, refresh);

  const complete = act<{ data: { id: string; status: any } }>(statusFn as any, "Tarefa concluída.");
  const archive = act<{ data: { id: string; archived: boolean } }>(archiveFn as any, "Tarefa arquivada.");
  const remove = act<{ data: { id: string } }>(deleteFn as any, "Tarefa excluída.");
  const restore = act<{ data: { id: string } }>(restoreFn as any, "Tarefa restaurada.");
  const purge = act<{ data: { id: string } }>(purgeFn as any, "Tarefa removida definitivamente.");
  const duplicate = act<{ data: { id: string } }>(duplicateFn as any, "Tarefa duplicada.");

  const groups = useMemo(() => groupTasks(tasks), [tasks]);
  const openTaskId = search.task ?? null;

  const openTask = (id: string | null) => navigate({ search: (prev: Search) => ({ ...prev, task: id ?? undefined }) as Search });
  const applyQuick = (key: string) => {
    setQuick(key);
    navigate({ search: (prev: Search) => ({ ...prev, quick: key === "all" ? undefined : key }) as Search });
  };

  const handleEdit = (id: string) => {
    const found = tasks.find((t) => t.id === id) ?? null;
    setEditing(found);
    setDialogOpen(true);
  };

  return (
    <AppShell title="Tarefas" subtitle="Tudo o que a operação precisa fazer — suas tarefas e as da equipe.">
      <div className="space-y-4">
        {/* Cabeçalho de ações */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Pesquisar tarefas…" className="pl-9" />
          </div>
          <div className="flex rounded-lg border border-border bg-card p-1">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  view === v.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <v.icon className="h-3.5 w-3.5" />
                {v.label}
              </button>
            ))}
          </div>
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Nova tarefa
          </Button>
        </div>

        {/* Contadores */}
        {counts && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Atrasadas", value: counts.overdue, key: "overdue", tone: "text-rose-600" },
              { label: "Hoje", value: counts.today, key: "today", tone: "text-amber-600" },
              { label: "Próximas", value: counts.upcoming, key: "upcoming", tone: "text-sky-600" },
              { label: "Concluídas", value: counts.done, key: "done", tone: "text-emerald-600" },
            ].map((c) => (
              <button key={c.key} onClick={() => applyQuick(c.key)} className="card-soft p-4 text-left transition-shadow hover:shadow-sm">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.label}</p>
                <p className={cn("mt-1 text-2xl font-semibold tabular-nums", c.tone)}>{c.value}</p>
              </button>
            ))}
          </div>
        )}

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-lg border border-border bg-card p-1">
            {QUICK_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => applyQuick(f.key)}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  quick === f.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
            {perms.isAdmin && (
              <button
                onClick={() => applyQuick("trash")}
                className={cn(
                  "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                  quick === "trash" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                Lixeira
              </button>
            )}
          </div>

          {perms.isManager && (
            <>
              <Select value={assignee} onValueChange={setAssignee}>
                <SelectTrigger className="h-9 w-[170px]"><SelectValue placeholder="Responsável" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os responsáveis</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant={showTeam ? "default" : "outline"} size="sm" onClick={() => setShowTeam((v) => !v)}>
                Equipe
              </Button>
            </>
          )}

          <Select value={priority} onValueChange={setPriority}>
            <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Prioridade" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas prioridades</SelectItem>
              {Object.entries(PRIORITY_UI).map(([key, meta]) => (
                <SelectItem key={key} value={key}>{meta.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos status</SelectItem>
              {Object.entries(STATUS_UI).map(([key, meta]) => (
                <SelectItem key={key} value={key}>{meta.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Visão de equipe */}
        {showTeam && perms.isManager && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.team ?? []).map((member) => (
              <button
                key={member.id}
                onClick={() => setAssignee(member.id)}
                className={cn(
                  "card-soft p-4 text-left transition-shadow hover:shadow-sm",
                  assignee === member.id && "ring-1 ring-primary",
                )}
              >
                <p className="text-sm font-semibold">{member.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {member.total} tarefas · <span className="text-rose-600">{member.overdue} atrasadas</span> · {member.today} hoje · {member.done} concluídas
                </p>
              </button>
            ))}
          </div>
        )}

        {/* Conteúdo */}
        {isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg border border-border bg-muted/40" />
            ))}
          </div>
        ) : isError ? (
          <div className="card-soft flex flex-col items-center gap-3 p-10 text-center">
            <p className="text-sm text-muted-foreground">{(error as Error).message}</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>Tentar novamente</Button>
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState title="Nenhuma tarefa aqui" description="Crie uma tarefa ou ajuste os filtros." />
        ) : quick === "trash" ? (
          <TrashList tasks={tasks} onRestore={(id) => restore.mutate({ data: { id } })} onPurge={(id) => setConfirmDelete({ id, hard: true })} />
        ) : view === "kanban" ? (
          <KanbanView tasks={tasks} onOpen={openTask} onStatus={(id, s) => complete.mutate({ data: { id, status: s } })} />
        ) : view === "calendar" ? (
          <CalendarView tasks={tasks} onOpen={openTask} />
        ) : (
          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.key}>
                <button
                  onClick={() => setCollapsed((c) => ({ ...c, [group.key]: !c[group.key] }))}
                  className="mb-2 flex w-full items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  {group.label}
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">{group.tasks.length}</span>
                </button>
                {!collapsed[group.key] && (
                  <div className="card-soft divide-y divide-border">
                    {group.tasks.map((task) => (
                      <TaskLine
                        key={task.id}
                        task={task}
                        onOpen={() => openTask(task.id)}
                        onComplete={() => complete.mutate({ data: { id: task.id, status: task.status === "done" ? "pending" : "done" } })}
                        onEdit={() => handleEdit(task.id)}
                        onDuplicate={() => duplicate.mutate({ data: { id: task.id } })}
                        onArchive={() => archive.mutate({ data: { id: task.id, archived: !task.archived_at } })}
                        onDelete={() => setConfirmDelete({ id: task.id })}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        members={members}
        me={me}
        canAssignOthers={perms.isManager}
        task={editing}
      />

      <TaskDetail
        taskId={openTaskId}
        onOpenChange={() => openTask(null)}
        onEdit={(id) => {
          openTask(null);
          handleEdit(id);
        }}
        onDelete={(id) => setConfirmDelete({ id })}
      />

      <AlertDialog open={Boolean(confirmDelete)} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmDelete?.hard ? "Excluir permanentemente?" : "Excluir esta tarefa?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirmDelete?.hard
                ? "A tarefa será removida do banco de dados e não poderá ser recuperada."
                : "A tarefa sai das listas e vai para a lixeira do administrador."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmDelete) return;
                if (confirmDelete.hard) purge.mutate({ data: { id: confirmDelete.id } });
                else remove.mutate({ data: { id: confirmDelete.id } });
                setConfirmDelete(null);
                openTask(null);
              }}
            >
              Excluir tarefa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}

/** Mutation padrão das ações rápidas (toast + revalidação). */
function useMutationFactory<T>(fn: (input: T) => Promise<unknown>, message: string, refresh: () => void) {
  return useMutation({
    mutationFn: (input: T) => fn(input),
    onSuccess: () => {
      toast.success(message);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

function TaskLine({
  task,
  onOpen,
  onComplete,
  onEdit,
  onDuplicate,
  onArchive,
  onDelete,
}: {
  task: TaskRow;
  onOpen: () => void;
  onComplete: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const priority = PRIORITY_UI[task.priority] ?? PRIORITY_UI["medium"]!;
  return (
    <div className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
      <Checkbox checked={task.status === "done"} onCheckedChange={onComplete} aria-label="Concluir tarefa" />
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className={cn("truncate text-sm font-medium", task.status === "done" && "text-muted-foreground line-through")}>{task.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          <span className={cn(isOverdue(task) && "text-rose-600")}>{formatDue(task.due_at)}</span>
          {task.assigned_name ? ` · ${task.assigned_name}` : ""}
          {task.lead_name ? ` · Lead: ${task.lead_name}` : ""}
          {task.client_name ? ` · Cliente: ${task.client_name}` : ""}
        </p>
      </button>
      <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", priority.text)}>
        <span className={cn("h-2 w-2 rounded-full", priority.dot)} />
        {priority.label}
      </span>
      {task.lead_id && (
        <Link to="/leads" search={{ lead: task.lead_id }}>
          <Button size="sm" variant="ghost">Abrir lead</Button>
        </Link>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" aria-label="Ações da tarefa">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {task.can_edit && <DropdownMenuItem onClick={onEdit}>Editar</DropdownMenuItem>}
          {task.can_edit && <DropdownMenuItem onClick={onDuplicate}>Duplicar</DropdownMenuItem>}
          <DropdownMenuItem onClick={onComplete}>{task.status === "done" ? "Reabrir" : "Concluir"}</DropdownMenuItem>
          {task.can_edit && <DropdownMenuItem onClick={onArchive}>{task.archived_at ? "Desarquivar" : "Arquivar"}</DropdownMenuItem>}
          {task.can_delete && (
            <DropdownMenuItem onClick={onDelete} className="text-rose-600">Excluir</DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function KanbanView({ tasks, onOpen, onStatus }: { tasks: TaskRow[]; onOpen: (id: string) => void; onStatus: (id: string, status: string) => void }) {
  const columns = [
    { key: "pending", label: "Pendente" },
    { key: "in_progress", label: "Em andamento" },
    { key: "done", label: "Concluída" },
  ];
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {columns.map((column) => (
        <div
          key={column.key}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const id = e.dataTransfer.getData("text/plain");
            if (id) onStatus(id, column.key);
          }}
          className="rounded-xl border border-border bg-muted/30 p-2"
        >
          <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{column.label}</p>
          <div className="space-y-2">
            {tasks
              .filter((t) => t.status === column.key)
              .map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                  onClick={() => onOpen(task.id)}
                  className="cursor-pointer rounded-lg border border-border bg-card p-3 shadow-sm"
                >
                  <p className="text-sm font-medium">{task.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDue(task.due_at)}
                    {task.assigned_name ? ` · ${task.assigned_name}` : ""}
                  </p>
                </div>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function CalendarView({ tasks, onOpen }: { tasks: TaskRow[]; onOpen: (id: string) => void }) {
  const byDay = new Map<string, TaskRow[]>();
  for (const task of tasks) {
    const key = task.due_at ? new Date(task.due_at).toLocaleDateString("pt-BR") : "Sem data";
    byDay.set(key, [...(byDay.get(key) ?? []), task]);
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[...byDay.entries()].map(([day, list]) => (
        <div key={day} className="card-soft p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{day}</p>
          <ul className="mt-2 space-y-2">
            {list.map((task) => (
              <li key={task.id}>
                <button onClick={() => onOpen(task.id)} className="w-full text-left text-sm hover:underline">
                  {task.due_at ? new Date(task.due_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " · " : ""}
                  {task.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function TrashList({ tasks, onRestore, onPurge }: { tasks: TaskRow[]; onRestore: (id: string) => void; onPurge: (id: string) => void }) {
  return (
    <div className="card-soft divide-y divide-border">
      {tasks.map((task) => (
        <div key={task.id} className="flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{task.title}</p>
            <p className="text-xs text-muted-foreground">
              Responsável: {task.assigned_name ?? "—"} · Excluída por {task.deleted_by_name ?? "—"} em{" "}
              {task.deleted_at ? new Date(task.deleted_at).toLocaleString("pt-BR") : "—"}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => onRestore(task.id)}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Restaurar
          </Button>
          <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => onPurge(task.id)}>
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            Excluir definitivamente
          </Button>
        </div>
      ))}
    </div>
  );
}
