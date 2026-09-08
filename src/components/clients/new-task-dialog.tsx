import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PRIORITIES } from "@/lib/client-workspace";
import { createTask, getPipelineBoard } from "@/lib/clients.functions";

type Option = { id: string; name: string };

const EMPTY = {
  title: "",
  description: "",
  briefing: "",
  referencesText: "",
  driveUrl: "",
  priority: "medium",
  dueDate: "",
  assigneeId: "none",
};

/** Formulário completo de nova tarefa, com escolha de esteira e coluna. */
export function NewTaskDialog({
  open,
  onOpenChange,
  clientId,
  pipelines,
  members,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string;
  pipelines: Option[];
  members: Option[];
  onCreated: () => void;
}) {
  const fetchBoard = useServerFn(getPipelineBoard);
  const save = useServerFn(createTask);

  const [pipelineId, setPipelineId] = useState(pipelines[0]?.id ?? "");
  const [columnId, setColumnId] = useState("");
  const [labels, setLabels] = useState<string[]>([]);
  const [labelText, setLabelText] = useState("");
  const [form, setForm] = useState(EMPTY);

  const board = useQuery({
    queryKey: ["client-board", pipelineId],
    queryFn: () => fetchBoard({ data: { pipelineId } }),
    enabled: open && Boolean(pipelineId),
  });

  useEffect(() => {
    const first = board.data?.columns?.[0]?.id;
    if (first && !board.data?.columns.some((c) => c.id === columnId)) setColumnId(first);
  }, [board.data, columnId]);

  useEffect(() => {
    if (open && !pipelineId && pipelines[0]) setPipelineId(pipelines[0].id);
  }, [open, pipelineId, pipelines]);

  const create = useMutation({
    mutationFn: () =>
      save({
        data: {
          clientId,
          pipelineId,
          columnId,
          title: form.title.trim(),
          description: form.description || undefined,
          briefing: form.briefing || undefined,
          referencesText: form.referencesText || undefined,
          driveUrl: form.driveUrl || undefined,
          priority: form.priority as "low" | "medium" | "high" | "urgent",
          dueDate: form.dueDate || undefined,
          assigneeId: form.assigneeId === "none" ? null : form.assigneeId,
          labels,
        },
      }),
    onSuccess: () => {
      toast.success("Tarefa criada");
      setForm(EMPTY);
      setLabels([]);
      onOpenChange(false);
      onCreated();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Título</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Criativo 05 — Estrutura da pousada" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Esteira</Label>
              <Select value={pipelineId} onValueChange={setPipelineId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar" />
                </SelectTrigger>
                <SelectContent>
                  {pipelines.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Coluna</Label>
              <Select value={columnId} onValueChange={setColumnId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecionar" />
                </SelectTrigger>
                <SelectContent>
                  {(board.data?.columns ?? []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Responsável</Label>
              <Select value={form.assigneeId} onValueChange={(v) => setForm({ ...form, assigneeId: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem responsável</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prioridade</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p.key} value={p.key}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prazo</Label>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Link do Drive</Label>
              <Input value={form.driveUrl} onChange={(e) => setForm({ ...form, driveUrl: e.target.value })} placeholder="https://drive.google.com/..." />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Etiquetas</Label>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const value = labelText.trim();
                if (!value || labels.includes(value)) return;
                setLabels([...labels, value]);
                setLabelText("");
              }}
            >
              <Input value={labelText} onChange={(e) => setLabelText(e.target.value)} placeholder="Vídeo, Institucional…" />
              <Button type="submit" variant="outline">
                Adicionar
              </Button>
            </form>
            {labels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {labels.map((l) => (
                  <Badge key={l} variant="secondary" className="cursor-pointer" onClick={() => setLabels(labels.filter((x) => x !== l))}>
                    {l} ✕
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {(
            [
              ["description", "Descrição"],
              ["briefing", "Briefing"],
              ["referencesText", "Referências"],
            ] as const
          ).map(([field, label]) => (
            <div key={field} className="space-y-1.5">
              <Label>{label}</Label>
              <Textarea rows={2} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} />
            </div>
          ))}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!form.title.trim() || !columnId || create.isPending} onClick={() => create.mutate()}>
            Criar tarefa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
