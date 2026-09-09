import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDateTime } from "@/components/ui-bits";
import { TaskCustomFields } from "@/components/clients/task-fields";
import { PRIORITIES } from "@/lib/client-workspace";
import {
  addAttachment,
  addChecklistItem,
  addComment,
  deleteTask,
  getTaskDetail,
  removeAttachment,
  removeChecklistItem,
  toggleChecklistItem,
  updateTask,
} from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

const TABS = ["Detalhes", "Checklist", "Arquivos", "Comentários", "Histórico"] as const;

export function TaskDialog({
  taskId,
  onClose,
  onChanged,
}: {
  taskId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const fetchDetail = useServerFn(getTaskDetail);
  const save = useServerFn(updateTask);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Detalhes");
  const [draft, setDraft] = useState({ description: "", briefing: "", references_text: "", internal_notes: "", drive_url: "" });
  const [checkText, setCheckText] = useState("");
  const [commentText, setCommentText] = useState("");
  const [file, setFile] = useState({ name: "", url: "" });

  const detail = useQuery({
    queryKey: ["client-task", taskId],
    queryFn: () => fetchDetail({ data: { taskId: taskId! } }),
    enabled: Boolean(taskId),
  });

  useEffect(() => {
    if (!detail.data) return;
    const t = detail.data.task;
    setDraft({
      description: t.description ?? "",
      briefing: t.briefing ?? "",
      references_text: t.references_text ?? "",
      internal_notes: t.internal_notes ?? "",
      drive_url: t.drive_url ?? "",
    });
  }, [detail.data?.task?.id]);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["client-task", taskId] });
    onChanged();
  };

  const patch = useMutation({
    mutationFn: (p: Record<string, unknown>) => save({ data: { taskId: taskId!, patch: p as never } }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });

  const addCheck = useServerFn(addChecklistItem);
  const toggleCheck = useServerFn(toggleChecklistItem);
  const delCheck = useServerFn(removeChecklistItem);
  const postComment = useServerFn(addComment);
  const attach = useServerFn(addAttachment);
  const detach = useServerFn(removeAttachment);
  const remove = useServerFn(deleteTask);

  const task = detail.data?.task;
  const checklist = detail.data?.checklist ?? [];
  const done = checklist.filter((c: { done: boolean }) => c.done).length;

  return (
    <Dialog open={Boolean(taskId)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] w-full max-w-4xl overflow-y-auto">
        {!task ? (
          <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl">{task.title}</DialogTitle>
              {task.subtitle && <p className="text-sm text-muted-foreground">{task.subtitle}</p>}
            </DialogHeader>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={task.column_id} onValueChange={(v) => patch.mutate({ column_id: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(detail.data?.columns ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Prioridade</Label>
                <Select value={task.priority} onValueChange={(v) => patch.mutate({ priority: v })}>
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
                <Label className="text-xs">Responsável</Label>
                <Select value={task.assignee_id ?? "none"} onValueChange={(v) => patch.mutate({ assignee_id: v === "none" ? null : v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem responsável</SelectItem>
                    {(detail.data?.members ?? []).map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Prazo</Label>
                <Input
                  type="date"
                  value={task.due_date ?? ""}
                  onChange={(e) => patch.mutate({ due_date: e.target.value || null })}
                />
              </div>
            </div>

            <TaskCustomFields taskId={task.id} pipelineId={task.pipeline_id} members={detail.data?.members ?? []} onChanged={onChanged} />



            <div className="mt-2 flex flex-wrap gap-1 border-b pb-2">
              {TABS.map((t) => (
                <Button key={t} size="sm" variant={tab === t ? "secondary" : "ghost"} onClick={() => setTab(t)}>
                  {t}
                </Button>
              ))}
            </div>

            {tab === "Detalhes" && (
              <div className="space-y-4">
                {(
                  [
                    ["description", "Descrição"],
                    ["briefing", "Briefing"],
                    ["references_text", "Referências"],
                    ["internal_notes", "Observações internas"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-1.5">
                    <Label className="text-xs">{label}</Label>
                    <Textarea
                      rows={3}
                      value={draft[field]}
                      onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                      onBlur={() => patch.mutate({ [field]: draft[field] || null })}
                    />
                  </div>
                ))}
                <div className="space-y-1.5">
                  <Label className="text-xs">Link do Drive</Label>
                  <Input
                    value={draft.drive_url}
                    onChange={(e) => setDraft({ ...draft, drive_url: e.target.value })}
                    onBlur={() => patch.mutate({ drive_url: draft.drive_url || null })}
                    placeholder="https://drive.google.com/..."
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(task.labels ?? []).map((l: string) => (
                    <Badge key={l} variant="secondary">
                      {l}
                    </Badge>
                  ))}
                </div>
                {detail.data?.canDelete && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={async () => {
                      if (!confirm("Excluir esta tarefa definitivamente?")) return;
                      try {
                        await remove({ data: { taskId: task.id } });
                        toast.success("Tarefa excluída");
                        onChanged();
                        onClose();
                      } catch (e) {
                        toast.error((e as Error).message);
                      }
                    }}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" /> Excluir tarefa
                  </Button>
                )}
              </div>
            )}

            {tab === "Checklist" && (
              <div className="space-y-3">
                {checklist.length > 0 && (
                  <div className="flex items-center gap-3">
                    <Progress value={(done / checklist.length) * 100} className="h-2" />
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {Math.round((done / checklist.length) * 100)}%
                    </span>
                  </div>
                )}
                {checklist.map((item: { id: string; title: string; done: boolean }) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <Checkbox
                      checked={item.done}
                      onCheckedChange={async (v) => {
                        await toggleCheck({ data: { itemId: item.id, done: Boolean(v) } });
                        refresh();
                      }}
                    />
                    <span className={cn("flex-1 text-sm", item.done && "text-muted-foreground line-through")}>{item.title}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await delCheck({ data: { itemId: item.id } });
                        refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!checkText.trim()) return;
                    await addCheck({ data: { taskId: task.id, title: checkText.trim() } });
                    setCheckText("");
                    refresh();
                  }}
                >
                  <Input value={checkText} onChange={(e) => setCheckText(e.target.value)} placeholder="Novo item" />
                  <Button type="submit" size="icon">
                    <Plus className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            )}

            {tab === "Arquivos" && (
              <div className="space-y-3">
                {(detail.data?.attachments ?? []).map((f: { id: string; name: string; url: string }) => (
                  <div key={f.id} className="flex items-center gap-2 rounded-lg border p-2.5">
                    <Link2 className="h-4 w-4 text-muted-foreground" />
                    <a href={f.url} target="_blank" rel="noreferrer" className="flex-1 truncate text-sm hover:underline">
                      {f.name}
                    </a>
                    {detail.data?.canDelete && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          await detach({ data: { attachmentId: f.id } });
                          refresh();
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!file.name.trim() || !file.url.trim()) return;
                    await attach({ data: { taskId: task.id, name: file.name.trim(), url: file.url.trim(), kind: "link" } });
                    setFile({ name: "", url: "" });
                    refresh();
                  }}
                >
                  <Input className="flex-1" value={file.name} onChange={(e) => setFile({ ...file, name: e.target.value })} placeholder="Nome" />
                  <Input className="flex-[2]" value={file.url} onChange={(e) => setFile({ ...file, url: e.target.value })} placeholder="https://" />
                  <Button type="submit">Adicionar</Button>
                </form>
              </div>
            )}

            {tab === "Comentários" && (
              <div className="space-y-3">
                {(detail.data?.comments ?? []).map((c: { id: string; userName: string; body: string; created_at: string }) => (
                  <div key={c.id} className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">
                      {c.userName} · {formatDateTime(c.created_at)}
                    </p>
                    <p className="mt-1 text-sm">{c.body}</p>
                  </div>
                ))}
                <form
                  className="flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!commentText.trim()) return;
                    await postComment({ data: { taskId: task.id, body: commentText.trim() } });
                    setCommentText("");
                    refresh();
                  }}
                >
                  <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Escreva um comentário" />
                  <Button type="submit">Enviar</Button>
                </form>
              </div>
            )}

            {tab === "Histórico" && (
              <ul className="space-y-2">
                {(detail.data?.activity ?? []).map((a: { id: string; userName: string; description: string; created_at: string }) => (
                  <li key={a.id} className="text-sm">
                    <span className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</span>
                    <p>
                      {a.userName} {a.description}
                    </p>
                  </li>
                ))}
                {(detail.data?.activity ?? []).length === 0 && <p className="text-sm text-muted-foreground">Sem histórico ainda.</p>}
              </ul>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
