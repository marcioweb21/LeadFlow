import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createTaskFull, updateTask, getTaskOptions, TASK_PRIORITIES, type TaskRow } from "@/lib/tasks.functions";
import { PRIORITY_UI } from "@/lib/task-ui";

type Member = { id: string; name: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: Member[];
  me: string;
  canAssignOthers: boolean;
  task?: TaskRow | null;
};

const RELATIONS = [
  { key: "none", label: "Nenhum" },
  { key: "lead", label: "Lead" },
  { key: "client", label: "Cliente" },
  { key: "deal", label: "Negócio (etapa)" },
];

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export function TaskDialog({ open, onOpenChange, members, me, canAssignOthers, task }: Props) {
  const queryClient = useQueryClient();
  const create = useServerFn(createTaskFull);
  const update = useServerFn(updateTask);
  const fetchOptions = useServerFn(getTaskOptions);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assignedTo, setAssignedTo] = useState(me);
  const [priority, setPriority] = useState<string>("medium");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [relation, setRelation] = useState("none");
  const [leadId, setLeadId] = useState<string>("");
  const [clientId, setClientId] = useState<string>("");
  const [stageId, setStageId] = useState<string>("");
  const [tags, setTags] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [recurrenceKind, setRecurrenceKind] = useState("weekly");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    const due = toLocalInput(task?.due_at ?? null);
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setAssignedTo(task?.assigned_to ?? me);
    setPriority(task?.priority ?? "medium");
    setDate(due.date);
    setTime(due.time);
    setLeadId(task?.lead_id ?? "");
    setClientId(task?.client_id ?? "");
    setStageId(task?.stage_id ?? "");
    setRelation(task?.lead_id ? "lead" : task?.client_id ? "client" : task?.stage_id ? "deal" : "none");
    setTags((task?.tags ?? []).join(", "));
    setRecurring(Boolean(task?.recurrence));
    setRecurrenceKind(task?.recurrence?.kind ?? "weekly");
    setSearch("");
  }, [open, task, me]);

  const { data: options } = useQuery({
    queryKey: ["task-options", search],
    queryFn: () => fetchOptions({ data: { search: search || undefined } }),
    enabled: open,
  });

  const save = useMutation({
    mutationFn: async () => {
      const dueAt = date ? new Date(`${date}T${time || "09:00"}`).toISOString() : null;
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        assignedTo: assignedTo || me,
        priority: priority as (typeof TASK_PRIORITIES)[number],
        dueAt,
        leadId: relation === "lead" && leadId ? leadId : null,
        clientId: relation === "client" && clientId ? clientId : null,
        stageId: relation === "deal" && stageId ? stageId : null,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        recurrence: recurring ? { kind: recurrenceKind as "daily" | "weekly" | "monthly" | "custom" } : null,
      };
      if (task) return update({ data: { id: task.id, ...payload } });
      return create({ data: payload });
    },
    onSuccess: () => {
      toast.success(task ? "Tarefa atualizada." : "Tarefa criada.");
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["home-overview"] });
      onOpenChange(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{task ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Título</Label>
            <Input id="task-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Revisar campanha do cliente X" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Descrição</Label>
            <Textarea id="task-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes, contexto ou checklist rápido" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Responsável</Label>
              <Select value={assignedTo} onValueChange={setAssignedTo} disabled={!canAssignOthers}>
                <SelectTrigger><SelectValue placeholder="Selecionar usuário" /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>{PRIORITY_UI[p]?.label ?? p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-date">Data</Label>
              <Input id="task-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-time">Horário</Label>
              <Input id="task-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Relacionar a</Label>
            <Select value={relation} onValueChange={setRelation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {RELATIONS.map((r) => (
                  <SelectItem key={r.key} value={r.key}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {relation !== "none" && (
            <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
              {relation !== "deal" && (
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pesquisar…" />
              )}
              {relation === "lead" && (
                <Select value={leadId} onValueChange={setLeadId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar lead" /></SelectTrigger>
                  <SelectContent>
                    {(options?.leads ?? []).map((l: any) => (
                      <SelectItem key={l.id} value={l.id}>{l.name}{l.company ? ` · ${l.company}` : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {relation === "client" && (
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar cliente" /></SelectTrigger>
                  <SelectContent>
                    {(options?.clients ?? []).map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {relation === "deal" && (
                <Select value={stageId} onValueChange={setStageId}>
                  <SelectTrigger><SelectValue placeholder="Selecionar etapa do pipeline" /></SelectTrigger>
                  <SelectContent>
                    {(options?.stages ?? []).map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="task-tags">Etiquetas</Label>
            <Input id="task-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="separadas por vírgula" />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <p className="text-sm font-medium">Tarefa recorrente</p>
              <p className="text-xs text-muted-foreground">Repetir esta tarefa automaticamente.</p>
            </div>
            <Switch checked={recurring} onCheckedChange={setRecurring} />
          </div>

          {recurring && (
            <Select value={recurrenceKind} onValueChange={setRecurrenceKind}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Diariamente</SelectItem>
                <SelectItem value="weekly">Semanalmente</SelectItem>
                <SelectItem value="monthly">Mensalmente</SelectItem>
                <SelectItem value="custom">Dias personalizados</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={() => save.mutate()} disabled={title.trim().length < 2 || save.isPending}>
            {task ? "Salvar" : "Criar tarefa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
