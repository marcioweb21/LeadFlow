import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { DateBadge, Initials, PRIORITY_LABEL } from "@/components/ops-bits";
import { saveTask, toggleTask, deleteTask, listOpsTasks } from "@/lib/operations.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type Defaults = { clientId?: string | undefined; projectId?: string | undefined; leadId?: string | undefined };

/** Drawer único para criar e editar tarefas, com vínculo a cliente e projeto. */
export function TaskDrawer({
  open,
  onOpenChange,
  defaults,
  task,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaults?: Defaults | undefined;
  task?: any;
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveTask);
  const fetchMeta = useServerFn(listOpsTasks);
  const meta = useQuery({ queryKey: ["ops-task-meta"], queryFn: () => fetchMeta({ data: { scope: "open", limit: 1 } }), enabled: open });

  const [form, setForm] = useState({
    title: "",
    description: "",
    dueAt: "",
    assignedTo: "",
    clientId: defaults?.clientId ?? "",
    projectId: defaults?.projectId ?? "",
    priority: "medium",
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      title: task?.title ?? "",
      description: task?.description ?? "",
      dueAt: task?.due_at ? new Date(task.due_at).toISOString().slice(0, 16) : "",
      assignedTo: task?.assigned_to ?? "",
      clientId: task?.client_id ?? defaults?.clientId ?? "",
      projectId: task?.project_id ?? defaults?.projectId ?? "",
      priority: task?.priority ?? "medium",
    });
  }, [open, task, defaults?.clientId, defaults?.projectId]);

  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          id: task?.id,
          title: form.title,
          description: form.description || null,
          dueAt: form.dueAt ? new Date(form.dueAt).toISOString() : null,
          assignedTo: form.assignedTo || null,
          clientId: form.clientId || null,
          projectId: form.projectId || null,
          leadId: defaults?.leadId ?? task?.lead_id ?? null,
          priority: form.priority as never,
        },
      }),
    onSuccess: () => {
      toast.success(task ? "Tarefa atualizada" : "Tarefa criada");
      onOpenChange(false);
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const projects = (meta.data?.projects ?? []).filter((p: any) => !form.clientId || p.client_id === form.clientId);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{task ? "Editar tarefa" : "Nova tarefa"}</SheetTitle>
        </SheetHeader>
        <div className="grid gap-3 px-4">
          <div className="grid gap-1.5">
            <Label>Título</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="grid gap-1.5">
            <Label>Descrição</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>Prazo</Label>
              <Input type="datetime-local" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label>Prioridade</Label>
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {Object.entries(PRIORITY_LABEL).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Responsável</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
            >
              <option value="">Sem responsável</option>
              {(meta.data?.members ?? []).map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.full_name ?? m.email}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label>Cliente</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.clientId}
              onChange={(e) => setForm({ ...form, clientId: e.target.value, projectId: "" })}
            >
              <option value="">Sem cliente</option>
              {(meta.data?.clients ?? []).map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.company || c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label>Projeto</Label>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            >
              <option value="">Sem projeto</option>
              {projects.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <SheetFooter>
          <Button disabled={form.title.trim().length < 2 || mutation.isPending} onClick={() => mutation.mutate()}>
            {task ? "Salvar" : "Criar tarefa"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** Linha de tarefa reutilizada em cliente, projeto e central de tarefas. */
export function TaskRow({ task, compact, onEdit }: { task: any; compact?: boolean | undefined; onEdit?: (() => void) | undefined }) {
  const queryClient = useQueryClient();
  const toggle = useServerFn(toggleTask);
  const remove = useServerFn(deleteTask);
  const [done, setDone] = useState(task.status === "done");

  const mutation = useMutation({
    mutationFn: (value: boolean) => toggle({ data: { id: task.id, done: value } }),
    onMutate: (value: boolean) => setDone(value),
    onError: (e: Error) => {
      setDone(task.status === "done");
      toast.error(e.message);
    },
    onSuccess: () => queryClient.invalidateQueries(),
  });

  const removeMutation = useMutation({
    mutationFn: () => remove({ data: { id: task.id } }),
    onSuccess: () => {
      toast.success("Tarefa removida");
      queryClient.invalidateQueries();
    },
  });

  const priority = PRIORITY_LABEL[task.priority ?? "medium"] ?? PRIORITY_LABEL["medium"]!;

  return (
    <div className={cn("flex items-center gap-3", compact ? "py-1.5" : "px-4 py-3")}>
      <Checkbox checked={done} onCheckedChange={(v) => mutation.mutate(!!v)} />
      <button className="min-w-0 flex-1 text-left" onClick={onEdit}>
        <p className={cn("truncate text-sm", done && "text-muted-foreground line-through")}>{task.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {[task.project?.name, task.client?.company || task.client?.name, task.leads?.name].filter(Boolean).join(" · ") || "Sem vínculo"}
        </p>
      </button>
      <DateBadge value={task.due_at} done={done} />
      {!compact && <span className={cn("text-xs", priority.className)}>{priority.label}</span>}
      {task.assignee && <Initials name={task.assignee.full_name ?? task.assignee.email} className="h-6 w-6" />}
      {!compact && (
        <Button size="sm" variant="ghost" onClick={() => removeMutation.mutate()}>
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
      {task.project_id && !compact && (
        <Link to="/projetos/$projectId" params={{ projectId: task.project_id }} className="text-xs text-primary hover:underline">
          Projeto
        </Link>
      )}
    </div>
  );
}
