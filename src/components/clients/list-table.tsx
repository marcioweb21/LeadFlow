import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowRightLeft, Copy, ExternalLink, GripVertical, MoreVertical, Plus, Trash2 } from "lucide-react";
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
import { FieldCell } from "@/components/clients/field-cell";
import { ColumnsMenu } from "@/components/clients/columns-menu";
import { FieldPanel } from "@/components/clients/field-panel";
import { priorityClass, priorityLabel, PRIORITIES } from "@/lib/client-workspace";
import { builtinLabel, prettyUrl, withProtocol, type FieldType, type FieldValue, type ListColumn } from "@/lib/client-fields";
import { getListConfig, reorderListColumns, setTaskFieldValue } from "@/lib/client-fields.functions";
import { createTask, deleteTask, duplicateTask, getPipelineBoard, updateTask } from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

type BoardTask = {
  id: string;
  columnId: string;
  title: string;
  priority: string;
  dueDate: string | null;
  labels: string[];
  assigneeId: string | null;
  assigneeName: string | null;
  position: number;
};

/** Visualização em tabela com colunas configuráveis por lista. */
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
  const fetchConfig = useServerFn(getListConfig);
  const addTask = useServerFn(createTask);
  const patchTask = useServerFn(updateTask);
  const copyTask = useServerFn(duplicateTask);
  const dropTask = useServerFn(deleteTask);
  const saveValue = useServerFn(setTaskFieldValue);
  const reorderCols = useServerFn(reorderListColumns);

  const [openTask, setOpenTask] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [fieldPanel, setFieldPanel] = useState(false);
  const [dragColumn, setDragColumn] = useState<string | null>(null);

  const board = useQuery({ queryKey: ["client-board", pipelineId], queryFn: () => fetchBoard({ data: { pipelineId } }) });
  const config = useQuery({ queryKey: ["list-config", pipelineId], queryFn: () => fetchConfig({ data: { pipelineId } }) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["client-board", pipelineId] });
    queryClient.invalidateQueries({ queryKey: ["client-workspace", clientId] });
  };
  const invalidateConfig = () => queryClient.invalidateQueries({ queryKey: ["list-config", pipelineId] });

  const mutate = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
  const saveField = useMutation({
    mutationFn: (input: { taskId: string; fieldId: string; value: FieldValue }) => saveValue({ data: input }),
    onSuccess: invalidateConfig,
    onError: (e: Error) => toast.error(e.message),
  });
  const reorderMutation = useMutation({
    mutationFn: (ids: string[]) => reorderCols({ data: { ids } }),
    onSuccess: invalidateConfig,
    onError: (e: Error) => toast.error(e.message),
  });

  if (board.isLoading || config.isLoading) return <p className="text-sm text-muted-foreground">Carregando tarefas…</p>;
  if (!board.data || !config.data) return null;

  const today = new Date().toISOString().slice(0, 10);
  const tasks = [...board.data.tasks].sort((a, b) => a.position - b.position) as BoardTask[];
  const statuses = board.data.columns;
  const members = board.data.members;
  const firstColumn = statuses[0]?.id;
  const columns = config.data.columns.filter((c) => c.visible);
  const values = config.data.values;

  const onDropColumn = (targetId: string) => {
    const all = config.data.columns;
    if (!dragColumn || dragColumn === targetId) return setDragColumn(null);
    const ids = all.map((c) => c.id).filter((id) => id !== dragColumn);
    ids.splice(all.findIndex((c) => c.id === targetId), 0, dragColumn);
    reorderMutation.mutate(ids);
    setDragColumn(null);
  };

  const builtinCell = (key: string, task: BoardTask) => {
    switch (key) {
      case "status":
        return (
          <Select
            value={task.columnId}
            onValueChange={(columnId) => mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { column_id: columnId } } }))}
          >
            <SelectTrigger className="h-8 w-40 border-none bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              {statuses.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "assignee":
        return (
          <Select
            value={task.assigneeId ?? "none"}
            onValueChange={(v) => mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { assignee_id: v === "none" ? null : v } } }))}
          >
            <SelectTrigger className="h-8 w-40 border-none bg-muted/50"><SelectValue placeholder="—" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sem responsável</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "due_date":
        return (
          <Input
            type="date"
            value={task.dueDate ?? ""}
            onChange={(e) => mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { due_date: e.target.value || null } } }))}
            className={cn("h-8 w-36 border-none bg-transparent hover:bg-muted/60", task.dueDate && task.dueDate < today && "text-destructive")}
          />
        );
      case "priority":
        return (
          <Select
            value={task.priority}
            onValueChange={(v) => mutate.mutate(() => patchTask({ data: { taskId: task.id, patch: { priority: v as never } } }))}
          >
            <SelectTrigger className={cn("h-8 w-32 border-none bg-muted/50", priorityClass(task.priority))}>
              <SelectValue>{priorityLabel(task.priority)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PRIORITIES.map((p) => (
                <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      case "labels":
        return task.labels.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {task.labels.map((l) => (
              <Badge key={l} variant="secondary" className="text-[10px]">{l}</Badge>
            ))}
          </span>
        );
      case "drive_url": {
        const url = (board.data.tasks.find((t) => t.id === task.id) as { driveUrl?: string } | undefined)?.driveUrl;
        return url ? (
          <a href={withProtocol(url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
            {prettyUrl(url)} <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      }
      default:
        return <span className="text-muted-foreground">—</span>;
    }
  };

  const cell = (column: ListColumn, task: BoardTask) => {
    if (column.source === "builtin") return builtinCell(column.fieldKey ?? "", task);
    const fieldId = column.fieldId!;
    return (
      <FieldCell
        type={column.type as FieldType}
        value={values[task.id]?.[fieldId] ?? null}
        config={column.config}
        people={members}
        onSave={(value) => saveField.mutate({ taskId: task.id, fieldId, value })}
      />
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <ColumnsMenu pipelineId={pipelineId} columns={config.data.columns} />
        <Button size="sm" variant="outline" onClick={() => setFieldPanel(true)}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar coluna
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[42rem] text-sm">
          <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium">Nome</th>
              {columns.map((c) => (
                <th
                  key={c.id}
                  draggable
                  onDragStart={() => setDragColumn(c.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDropColumn(c.id)}
                  className="group whitespace-nowrap px-4 py-2.5 text-left font-medium"
                >
                  <span className="flex items-center gap-1">
                    <GripVertical className="h-3 w-3 cursor-grab opacity-0 transition group-hover:opacity-60" />
                    {c.source === "builtin" ? builtinLabel(c.fieldKey ?? "") : c.name}
                  </span>
                </th>
              ))}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 && (
              <tr>
                <td colSpan={columns.length + 2} className="px-4 py-6 text-center text-sm text-muted-foreground">
                  Nenhuma tarefa nesta lista.
                </td>
              </tr>
            )}
            {tasks.map((task) => (
              <tr key={task.id} className="border-b last:border-0 hover:bg-muted/40">
                <td className="px-4 py-2 align-middle">
                  <button className="text-left font-medium hover:underline" onClick={() => setOpenTask(task.id)}>
                    {task.title}
                  </button>
                </td>
                {columns.map((c) => (
                  <td key={c.id} className="px-4 py-2 align-middle">
                    {cell(c, task)}
                  </td>
                ))}
                <td className="px-2 py-2">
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

      <FieldPanel
        open={fieldPanel}
        onOpenChange={setFieldPanel}
        pipelineId={pipelineId}
        fields={config.data.fields}
        columns={config.data.columns}
      />

      <TaskDialog
        taskId={openTask}
        onClose={() => setOpenTask(null)}
        onChanged={() => {
          invalidate();
          invalidateConfig();
        }}
      />
    </div>
  );
}
