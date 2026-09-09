import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, ArrowRightLeft, Copy, MoreVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TaskDialog } from "@/components/clients/task-dialog";
import { priorityClass, priorityLabel, PRIORITIES } from "@/lib/client-workspace";
import {
  createColumn,
  createTask,
  deleteColumn,
  duplicateTask,
  getPipelineBoard,
  moveTask,
  reorderColumns,
  updateColumn,
  updateTask,
} from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

type Filters = { assignee: string; priority: string; onlyLate: boolean };

export function PipelineBoard({
  pipelineId,
  clientId,
  onMove,
}: {
  pipelineId: string;
  clientId: string;
  onMove?: (task: { id: string; title: string }) => void;
}) {
  const queryClient = useQueryClient();
  const fetchBoard = useServerFn(getPipelineBoard);
  const addTask = useServerFn(createTask);
  const addColumn = useServerFn(createColumn);
  const patchColumn = useServerFn(updateColumn);
  const dropColumn = useServerFn(deleteColumn);
  const reorder = useServerFn(reorderColumns);
  const move = useServerFn(moveTask);
  const patchTask = useServerFn(updateTask);
  const copyTask = useServerFn(duplicateTask);

  const [openTask, setOpenTask] = useState<string | null>(null);
  const [newColumn, setNewColumn] = useState("");
  const [composer, setComposer] = useState<string | null>(null);
  const [composerText, setComposerText] = useState("");
  const [dragColumn, setDragColumn] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ assignee: "all", priority: "all", onlyLate: false });
  const [removing, setRemoving] = useState<{ id: string; name: string; tasks: number } | null>(null);
  const [moveTo, setMoveTo] = useState("archive");

  const { data, isLoading } = useQuery({
    queryKey: ["client-board", pipelineId],
    queryFn: () => fetchBoard({ data: { pipelineId } }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["client-board", pipelineId] });
    queryClient.invalidateQueries({ queryKey: ["client-workspace", clientId] });
  };

  const mutate = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const today = new Date().toISOString().slice(0, 10);
  const tasks = useMemo(() => {
    return (data?.tasks ?? []).filter((t) => {
      if (filters.assignee !== "all" && t.assigneeId !== filters.assignee) return false;
      if (filters.priority !== "all" && t.priority !== filters.priority) return false;
      if (filters.onlyLate && !(t.dueDate && t.dueDate < today)) return false;
      return true;
    });
  }, [data, filters, today]);

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando quadro…</p>;
  if (!data) return null;

  const canDelete = data.canDelete;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filters.assignee} onValueChange={(v) => setFilters({ ...filters, assignee: v })}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Responsável" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os responsáveis</SelectItem>
            {data.members.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filters.priority} onValueChange={(v) => setFilters({ ...filters, priority: v })}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            {PRIORITIES.map((p) => (
              <SelectItem key={p.key} value={p.key}>
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant={filters.onlyLate ? "secondary" : "outline"}
          onClick={() => setFilters({ ...filters, onlyLate: !filters.onlyLate })}
        >
          Atrasadas
        </Button>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {data.columns.map((column) => {
          const list = tasks.filter((t) => t.columnId === column.id).sort((a, b) => a.position - b.position);
          return (
            <div
              key={column.id}
              draggable
              onDragStart={() => setDragColumn(column.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const taskId = e.dataTransfer.getData("text/client-task");
                if (taskId) {
                  const ordered = [...list.map((t) => t.id).filter((id) => id !== taskId), taskId];
                  mutate.mutate(() => move({ data: { taskId, columnId: column.id, orderedIds: ordered } }));
                  return;
                }
                if (dragColumn && dragColumn !== column.id) {
                  const ids = data.columns.map((c) => c.id).filter((id) => id !== dragColumn);
                  ids.splice(data.columns.findIndex((c) => c.id === column.id), 0, dragColumn);
                  mutate.mutate(() => reorder({ data: { ids } }));
                }
                setDragColumn(null);
              }}
              className="flex w-[19rem] shrink-0 flex-col rounded-2xl bg-muted/40 p-3"
            >
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">{column.name}</p>
                <span className="rounded-full bg-card px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{list.length}</span>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon" variant="ghost" className="ml-auto h-7 w-7">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => {
                        const name = prompt("Novo nome da coluna", column.name);
                        if (name?.trim()) mutate.mutate(() => patchColumn({ data: { columnId: column.id, patch: { name: name.trim() } } }));
                      }}
                    >
                      Renomear
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        mutate.mutate(() =>
                          patchColumn({ data: { columnId: column.id, patch: { archived_at: new Date().toISOString() } } }),
                        )
                      }
                    >
                      <Archive className="mr-2 h-4 w-4" /> Arquivar
                    </DropdownMenuItem>
                    {canDelete && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => {
                            setMoveTo("archive");
                            setRemoving({ id: column.id, name: column.name, tasks: list.length });
                          }}
                        >
                          <Trash2 className="mr-2 h-4 w-4" /> Excluir
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="mt-3 space-y-2.5">
                {list.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/client-task", task.id)}
                    onClick={() => setOpenTask(task.id)}
                    className="cursor-pointer rounded-xl border bg-card p-3 transition hover:shadow-sm"
                  >
                    <div className="flex items-start gap-2">
                      <p className="flex-1 text-sm font-medium">{task.title}</p>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button size="icon" variant="ghost" className="h-6 w-6">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onClick={() => setOpenTask(task.id)}>Abrir</DropdownMenuItem>
                          {onMove && (
                            <DropdownMenuItem onClick={() => onMove({ id: task.id, title: task.title })}>
                              <ArrowRightLeft className="mr-2 h-4 w-4" /> Mover para
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem onClick={() => mutate.mutate(() => copyTask({ data: { taskId: task.id } }))}>
                            <Copy className="mr-2 h-4 w-4" /> Duplicar
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              mutate.mutate(() =>
                                patchTask({ data: { taskId: task.id, patch: { archived_at: new Date().toISOString() } } }),
                              )
                            }
                          >
                            <Archive className="mr-2 h-4 w-4" /> Arquivar
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    {task.subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{task.subtitle}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className={cn("font-medium", priorityClass(task.priority))}>{priorityLabel(task.priority)}</span>
                      {task.dueDate && (
                        <span className={cn("text-muted-foreground", task.dueDate < today && "text-destructive")}>
                          {new Date(`${task.dueDate}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}
                        </span>
                      )}
                      {task.assigneeName && <span className="text-muted-foreground">· {task.assigneeName}</span>}
                    </div>
                    {task.labels.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {task.labels.map((l) => (
                          <Badge key={l} variant="secondary" className="text-[10px]">
                            {l}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {composer === column.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!composerText.trim()) return;
                      mutate.mutate(() =>
                        addTask({
                          data: {
                            clientId,
                            pipelineId,
                            columnId: column.id,
                            title: composerText.trim(),
                            priority: "medium",
                            labels: [],
                          },
                        }),
                      );
                      setComposerText("");
                      setComposer(null);
                    }}
                  >
                    <Input autoFocus value={composerText} onChange={(e) => setComposerText(e.target.value)} placeholder="Título da tarefa" />
                  </form>
                ) : (
                  <button
                    onClick={() => setComposer(column.id)}
                    className="flex w-full items-center gap-1.5 rounded-lg px-2 py-2 text-xs text-muted-foreground hover:bg-card"
                  >
                    <Plus className="h-3.5 w-3.5" /> Adicionar tarefa
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <div className="w-[16rem] shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newColumn.trim()) return;
              mutate.mutate(() => addColumn({ data: { pipelineId, name: newColumn.trim() } }));
              setNewColumn("");
            }}
            className="rounded-2xl border border-dashed p-3"
          >
            <Input value={newColumn} onChange={(e) => setNewColumn(e.target.value)} placeholder="+ Adicionar coluna" />
          </form>
        </div>
      </div>

      <Dialog open={removing !== null} onOpenChange={(v) => !v && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir coluna “{removing?.name}”?</DialogTitle>
          </DialogHeader>
          {removing && removing.tasks > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Existem {removing.tasks} tarefa(s) nesta coluna. Escolha o que fazer com elas.
              </p>
              <div className="space-y-1.5">
                <Label>Tarefas</Label>
                <Select value={moveTo} onValueChange={setMoveTo}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="archive">Arquivar as tarefas</SelectItem>
                    {data.columns
                      .filter((c) => c.id !== removing.id)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          Mover para {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Esta ação não pode ser desfeita.</p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const target = removing;
                if (!target) return;
                const payload =
                  moveTo === "archive"
                    ? { columnId: target.id, tasks: "archive" as const }
                    : { columnId: target.id, tasks: "move" as const, moveToColumnId: moveTo };
                mutate.mutate(() => dropColumn({ data: payload }));
                setRemoving(null);
              }}
            >
              Excluir coluna
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={invalidate} />
    </div>
  );
}
