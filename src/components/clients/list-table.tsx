import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Archive, ArrowRightLeft, Copy, MoreVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TaskDialog } from "@/components/clients/task-dialog";
import { priorityClass, priorityLabel } from "@/lib/client-workspace";
import { createTask, deleteTask, duplicateTask, getPipelineBoard, updateTask } from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

/** Visualização em lista (tabela) das tarefas de uma lista do cliente. */
export function ListTable({
  pipelineId,
  clientId,
  onMove,
}: {
  pipelineId: string;
  clientId: string;
  onMove: (task: { id: string; title: string }) => void;
}) {
  const queryClient = useQueryClient();
  const fetchBoard = useServerFn(getPipelineBoard);
  const addTask = useServerFn(createTask);
  const patchTask = useServerFn(updateTask);
  const copyTask = useServerFn(duplicateTask);
  const dropTask = useServerFn(deleteTask);

  const [openTask, setOpenTask] = useState<string | null>(null);
  const [title, setTitle] = useState("");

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

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando tarefas…</p>;
  if (!data) return null;

  const today = new Date().toISOString().slice(0, 10);
  const tasks = [...data.tasks].sort((a, b) => a.position - b.position);
  const firstColumn = data.columns[0]?.id;

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Nome</th>
              <th className="px-4 py-2.5 text-left font-medium">Status</th>
              <th className="px-4 py-2.5 text-left font-medium">Prazo</th>
              <th className="px-4 py-2.5 text-left font-medium">Responsável</th>
              <th className="px-4 py-2.5 text-left font-medium">Prioridade</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-sm text-muted-foreground">
                  Nenhuma tarefa nesta lista.
                </td>
              </tr>
            )}
            {tasks.map((task) => (
              <tr key={task.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <button className="text-left font-medium hover:underline" onClick={() => setOpenTask(task.id)}>
                    {task.title}
                  </button>
                  {task.labels.length > 0 && (
                    <span className="ml-2 inline-flex gap-1">
                      {task.labels.map((l) => (
                        <Badge key={l} variant="secondary" className="text-[10px]">
                          {l}
                        </Badge>
                      ))}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <Select
                    value={task.columnId}
                    onValueChange={(columnId) => mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { column_id: columnId } } }))}
                  >
                    <SelectTrigger className="h-8 w-40 border-none bg-muted/60">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {data.columns.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </td>
                <td className={cn("px-4 py-2.5 text-muted-foreground", task.dueDate && task.dueDate < today && "text-destructive")}>
                  {task.dueDate ? new Date(`${task.dueDate}T12:00:00`).toLocaleDateString("pt-BR") : "—"}
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{task.assigneeName ?? "—"}</td>
                <td className={cn("px-4 py-2.5 font-medium", priorityClass(task.priority))}>{priorityLabel(task.priority)}</td>
                <td className="px-2 py-2.5">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" className="h-7 w-7">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => setOpenTask(task.id)}>Abrir</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => onMove({ id: task.id, title: task.title })}>
                        <ArrowRightLeft className="mr-2 h-4 w-4" /> Mover para
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => mutate.mutate(() => copyTask({ data: { taskId: task.id } }))}>
                        <Copy className="mr-2 h-4 w-4" /> Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { archived_at: new Date().toISOString() } } }))
                        }
                      >
                        <Archive className="mr-2 h-4 w-4" /> Arquivar
                      </DropdownMenuItem>
                      {data.canDelete && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => {
                              if (!confirm("Excluir tarefa? Esta ação não poderá ser desfeita.")) return;
                              mutate.mutate(() => dropTask({ data: { taskId: task.id } }));
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Excluir
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {firstColumn && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            mutate.mutate(() =>
              addTask({ data: { clientId, pipelineId, columnId: firstColumn, title: title.trim(), priority: "medium", labels: [] } }),
            );
            setTitle("");
          }}
        >
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Adicionar tarefa rápida" />
          <Button type="submit" variant="outline">
            <Plus className="mr-1.5 h-4 w-4" /> Adicionar
          </Button>
        </form>
      )}

      <TaskDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={invalidate} />
    </div>
  );
}
