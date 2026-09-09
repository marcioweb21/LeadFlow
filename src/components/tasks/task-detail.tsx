import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { getTaskDetail, setTaskStatus, archiveTask } from "@/lib/tasks.functions";
import { PRIORITY_UI, STATUS_UI, formatDue } from "@/lib/task-ui";
import { cn } from "@/lib/utils";

type Props = {
  taskId: string | null;
  onOpenChange: (open: boolean) => void;
  onEdit: (taskId: string) => void;
  onDelete: (taskId: string) => void;
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value ?? "—"}</span>
    </div>
  );
}

export function TaskDetail({ taskId, onOpenChange, onEdit, onDelete }: Props) {
  const queryClient = useQueryClient();
  const fetchDetail = useServerFn(getTaskDetail);
  const status = useServerFn(setTaskStatus);
  const archive = useServerFn(archiveTask);

  const { data, isLoading } = useQuery({
    queryKey: ["task-detail", taskId],
    queryFn: () => fetchDetail({ data: { id: taskId! } }),
    enabled: Boolean(taskId),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["task-detail", taskId] });
  };

  const statusMutation = useMutation({
    mutationFn: (next: "pending" | "in_progress" | "done") => status({ data: { id: taskId!, status: next } }),
    onSuccess: (_r, next) => {
      toast.success(next === "done" ? "Tarefa concluída." : "Status atualizado.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const archiveMutation = useMutation({
    mutationFn: (archived: boolean) => archive({ data: { id: taskId!, archived } }),
    onSuccess: () => {
      toast.success("Tarefa arquivada.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const task = data?.task;

  return (
    <Sheet open={Boolean(taskId)} onOpenChange={(open) => !open && onOpenChange(false)}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="pr-6 text-left">{task?.title ?? "Tarefa"}</SheetTitle>
        </SheetHeader>

        {isLoading || !task ? (
          <p className="p-4 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <div className="space-y-5 p-4">
            <div className="flex flex-wrap gap-2">
              <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", STATUS_UI[task.status]?.className)}>
                {STATUS_UI[task.status]?.label ?? task.status}
              </span>
              <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs font-medium", PRIORITY_UI[task.priority]?.text)}>
                <span className={cn("h-1.5 w-1.5 rounded-full", PRIORITY_UI[task.priority]?.dot)} />
                {PRIORITY_UI[task.priority]?.label}
              </span>
            </div>

            {task.description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>}

            <div className="divide-y divide-border rounded-lg border border-border px-3">
              <Row label="Responsável" value={task.assigned_name} />
              <Row label="Criador" value={task.created_name} />
              <Row label="Prazo" value={formatDue(task.due_at)} />
              <Row label="Lead" value={task.lead_name} />
              <Row label="Cliente" value={task.client_name} />
              <Row label="Etapa" value={task.stage_name} />
              <Row label="Etiquetas" value={task.tags.length ? task.tags.join(", ") : "—"} />
              <Row label="Criada em" value={new Date(task.created_at).toLocaleString("pt-BR")} />
              <Row label="Atualizada em" value={new Date(task.updated_at).toLocaleString("pt-BR")} />
              {task.completed_at && <Row label="Concluída em" value={new Date(task.completed_at).toLocaleString("pt-BR")} />}
              {task.archived_at && <Row label="Arquivada em" value={new Date(task.archived_at).toLocaleString("pt-BR")} />}
            </div>

            <div className="flex flex-wrap gap-2">
              {task.status !== "done" ? (
                <Button size="sm" onClick={() => statusMutation.mutate("done")}>Concluir</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => statusMutation.mutate("pending")}>Reabrir</Button>
              )}
              {task.status === "pending" && (
                <Button size="sm" variant="outline" onClick={() => statusMutation.mutate("in_progress")}>Iniciar</Button>
              )}
              {task.can_edit && <Button size="sm" variant="outline" onClick={() => onEdit(task.id)}>Editar</Button>}
              {task.can_edit && !task.archived_at && (
                <Button size="sm" variant="outline" onClick={() => archiveMutation.mutate(true)}>Arquivar</Button>
              )}
              {task.can_delete && (
                <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => onDelete(task.id)}>Excluir</Button>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Histórico</p>
              <ul className="space-y-2">
                {(data?.events ?? []).map((event: any) => (
                  <li key={event.id} className="text-sm">
                    <p>{event.description}</p>
                    <p className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString("pt-BR")}</p>
                  </li>
                ))}
                {(data?.events ?? []).length === 0 && <li className="text-sm text-muted-foreground">Sem registros.</li>}
              </ul>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
