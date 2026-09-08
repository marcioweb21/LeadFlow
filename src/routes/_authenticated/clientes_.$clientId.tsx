import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Archive, ArrowLeft, Copy, MoreVertical, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AccessGuard } from "@/components/access-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState, relativeTime } from "@/components/ui-bits";
import { PipelineBoard } from "@/components/clients/pipeline-board";
import { TaskDialog } from "@/components/clients/task-dialog";
import { NewTaskDialog } from "@/components/clients/new-task-dialog";
import { clientStatusLabel, PIPELINE_ICONS, PIPELINE_TEMPLATES, priorityLabel } from "@/lib/client-workspace";
import {
  createPipeline,
  deletePipeline,
  duplicatePipeline,
  getClientWorkspace,
  listClientAttachments,
  updatePipeline,
} from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/clientes_/$clientId")({
  head: () => ({
    meta: [
      { title: "Workspace do cliente — Lead Flow" },
      { name: "description", content: "Ambiente operacional do cliente: esteiras, colunas, tarefas, arquivos e histórico." },
      { property: "og:title", content: "Workspace do cliente — Lead Flow" },
      { property: "og:description", content: "Esteiras, tarefas e entregas de cada cliente em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AccessGuard module="clients">
      <ClientWorkspace />
    </AccessGuard>
  ),
});

const TABS = ["Visão geral", "Tarefas", "Criativos", "Copy", "Esteiras", "Arquivos", "Atividades"] as const;

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
}

function ClientWorkspace() {
  const { clientId } = Route.useParams();
  const queryClient = useQueryClient();
  const fetchWorkspace = useServerFn(getClientWorkspace);
  const fetchFiles = useServerFn(listClientAttachments);
  const newPipeline = useServerFn(createPipeline);
  const patchPipeline = useServerFn(updatePipeline);
  const dropPipeline = useServerFn(deletePipeline);
  const copyPipeline = useServerFn(duplicatePipeline);

  const [tab, setTab] = useState<(typeof TABS)[number]>("Visão geral");
  const [activePipeline, setActivePipeline] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const [taskDialog, setTaskDialog] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", icon: "Layers", viewMode: "kanban", template: "blank" });

  const { data, isLoading } = useQuery({
    queryKey: ["client-workspace", clientId],
    queryFn: () => fetchWorkspace({ data: { clientId } }),
  });
  const files = useQuery({
    queryKey: ["client-files", clientId],
    queryFn: () => fetchFiles({ data: { clientId } }),
    enabled: tab === "Arquivos",
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["client-workspace", clientId] });
  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) return <p className="p-6 text-sm text-muted-foreground">Carregando…</p>;

  const client = data.client;
  const board = activePipeline ?? data.pipelines[0]?.id ?? null;

  return (
    <div className="space-y-6 p-6">
      <Link to="/clientes" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Clientes
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-base font-semibold text-primary">
            {client.name.slice(0, 2).toUpperCase()}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">{client.name}</h1>
              <Badge variant="secondary">{clientStatusLabel(client.status)}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Gestor: {data.ownerName ?? "—"} · Início: {formatDate(client.started_at)}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setTaskDialog(true)} disabled={data.pipelines.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
          </Button>
          <Button variant="outline" onClick={() => setDialog(true)}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova esteira
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap gap-1 border-b pb-2">
        {TABS.map((t) => (
          <Button key={t} size="sm" variant={tab === t ? "secondary" : "ghost"} onClick={() => setTab(t)}>
            {t}
          </Button>
        ))}
      </div>

      {tab === "Visão geral" && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {[
              { label: "Tarefas abertas", value: data.stats.open },
              { label: "Tarefas atrasadas", value: data.stats.overdue },
              { label: "Criativos em produção", value: data.stats.creatives },
              { label: "Copies em produção", value: data.stats.copies },
              { label: "Pendências", value: data.stats.pending },
              { label: "Próximas entregas", value: data.stats.upcoming },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border bg-card p-4">
                <p className="text-2xl font-semibold tabular-nums">{item.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border bg-card p-5">
              <p className="mb-3 text-sm font-semibold">Atividades recentes</p>
              {data.activity.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma atividade ainda.</p>
              ) : (
                <ul className="space-y-3">
                  {data.activity.slice(0, 8).map((a) => (
                    <li key={a.id} className="text-sm">
                      <p>
                        <span className="font-medium">{a.userName}</span> {a.description}
                      </p>
                      <p className="text-xs text-muted-foreground">{relativeTime(a.createdAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="mb-3 text-sm font-semibold">Próximas entregas</p>
              {data.upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma entrega programada.</p>
              ) : (
                <ul className="space-y-3">
                  {data.upcoming.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                      <button className="truncate text-left hover:underline" onClick={() => setOpenTask(t.id)}>
                        {t.title}
                      </button>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDate(t.dueDate)} · {t.pipelineName}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {(tab === "Tarefas" || tab === "Criativos" || tab === "Copy") && (
        <TaskList
          tasks={data.tasks.filter((t) => {
            if (tab === "Tarefas") return true;
            const name = String(data.pipelines.find((p) => p.id === t.pipelineId)?.name ?? "").toLowerCase();
            return tab === "Criativos" ? name.includes("criativ") : name.includes("copy");
          })}
          pipelines={data.pipelines}
          onOpen={setOpenTask}
        />
      )}

      {tab === "Esteiras" && (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.pipelines.map((p) => (
              <div
                key={p.id}
                className={cn(
                  "rounded-2xl border bg-card p-4 transition hover:shadow-sm",
                  board === p.id && "border-primary/50 ring-1 ring-primary/20",
                )}
              >
                <div className="flex items-start gap-2">
                  <button className="flex-1 text-left" onClick={() => setActivePipeline(p.id)}>
                    <p className="font-semibold">{p.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {p.tasks} tarefas · {p.overdue} atrasadas
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Última atividade: {p.lastActivity ? relativeTime(p.lastActivity) : "—"}
                    </p>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" className="h-7 w-7">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          const name = prompt("Novo nome da esteira", p.name);
                          if (name?.trim()) run.mutate(() => patchPipeline({ data: { pipelineId: p.id, patch: { name: name.trim() } } }));
                        }}
                      >
                        Renomear
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          const description = prompt("Descrição da esteira", p.description ?? "");
                          if (description !== null)
                            run.mutate(() => patchPipeline({ data: { pipelineId: p.id, patch: { description } } }));
                        }}
                      >
                        Editar descrição
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          const withTasks = confirm("Deseja duplicar também as tarefas?");
                          run.mutate(() => copyPipeline({ data: { pipelineId: p.id, withTasks } }));
                        }}
                      >
                        <Copy className="mr-2 h-4 w-4" /> Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          run.mutate(() => patchPipeline({ data: { pipelineId: p.id, patch: { archived_at: new Date().toISOString() } } }))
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
                              if (!confirm("Excluir esteira? Esta ação removerá a esteira e todas as tarefas vinculadas a ela.")) return;
                              run.mutate(() => dropPipeline({ data: { pipelineId: p.id } }));
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Excluir esteira
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            ))}
            <button
              onClick={() => setDialog(true)}
              className="flex min-h-[7rem] items-center justify-center rounded-2xl border border-dashed text-sm text-muted-foreground hover:bg-muted/40"
            >
              <Plus className="mr-1.5 h-4 w-4" /> Nova esteira
            </button>
          </div>

          {board ? (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {data.pipelines.find((p) => p.id === board)?.name}
              </h2>
              <PipelineBoard pipelineId={board} clientId={clientId} />
            </div>
          ) : (
            <EmptyState title="Nenhuma esteira" description="Crie a primeira esteira para organizar a operação deste cliente." />
          )}

          {data.archivedPipelines.length > 0 && (
            <div className="rounded-2xl border bg-card p-4">
              <p className="mb-2 text-sm font-semibold">Arquivadas</p>
              <ul className="space-y-2 text-sm">
                {data.archivedPipelines.map((p) => (
                  <li key={p.id} className="flex items-center justify-between">
                    <span>{p.name}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => run.mutate(() => patchPipeline({ data: { pipelineId: p.id, patch: { archived_at: null } } }))}
                    >
                      Restaurar
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {tab === "Arquivos" && (
        <div className="rounded-2xl border bg-card p-5">
          {files.isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          ) : (files.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum arquivo ou link vinculado às tarefas deste cliente.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {(files.data ?? []).map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 border-b pb-2 last:border-0">
                  <a href={f.url} target="_blank" rel="noreferrer" className="truncate hover:underline">
                    {f.name}
                  </a>
                  <span className="shrink-0 text-xs text-muted-foreground">{f.taskTitle}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "Atividades" && (
        <div className="rounded-2xl border bg-card p-5">
          {data.activity.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma atividade registrada.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {data.activity.map((a) => (
                <li key={a.id}>
                  <p>
                    <span className="font-medium">{a.userName}</span> {a.description}
                  </p>
                  <p className="text-xs text-muted-foreground">{relativeTime(a.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nova esteira</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Edição de Criativos" />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Ícone</Label>
                <Select value={form.icon} onValueChange={(v) => setForm({ ...form, icon: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PIPELINE_ICONS.map((icon) => (
                      <SelectItem key={icon} value={icon}>
                        {icon}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Visualização</Label>
                <Select value={form.viewMode} onValueChange={(v) => setForm({ ...form, viewMode: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kanban">Kanban</SelectItem>
                    <SelectItem value="list">Lista</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Template</Label>
              <Select value={form.template} onValueChange={(v) => setForm({ ...form, template: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PIPELINE_TEMPLATES.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                run.mutate(() =>
                  newPipeline({
                    data: {
                      clientId,
                      name: form.name || undefined,
                      description: form.description || undefined,
                      icon: form.icon,
                      viewMode: form.viewMode as "kanban" | "list",
                      template: form.template,
                    },
                  }),
                );
                setDialog(false);
                setForm({ name: "", description: "", icon: "Layers", viewMode: "kanban", template: "blank" });
                setTab("Esteiras");
              }}
            >
              Criar esteira
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NewTaskDialog
        open={taskDialog}
        onOpenChange={setTaskDialog}
        clientId={clientId}
        pipelines={data.pipelines.map((p) => ({ id: p.id, name: p.name }))}
        members={data.members}
        onCreated={invalidate}
      />

      <TaskDialog taskId={openTask} onClose={() => setOpenTask(null)} onChanged={invalidate} />
    </div>
  );
}

function TaskList({
  tasks,
  pipelines,
  onOpen,
}: {
  tasks: {
    id: string;
    title: string;
    pipelineId: string;
    priority: string;
    dueDate: string | null;
    assigneeName: string | null;
  }[];
  pipelines: { id: string; name: string }[];
  onOpen: (id: string) => void;
}) {
  if (tasks.length === 0) return <EmptyState title="Nenhuma tarefa" description="As tarefas criadas nas esteiras aparecem aqui." />;
  return (
    <div className="overflow-x-auto rounded-2xl border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-4 py-3">Tarefa</th>
            <th className="px-4 py-3">Esteira</th>
            <th className="px-4 py-3">Responsável</th>
            <th className="px-4 py-3">Prioridade</th>
            <th className="px-4 py-3">Prazo</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} className="cursor-pointer border-t hover:bg-muted/30" onClick={() => onOpen(t.id)}>
              <td className="px-4 py-3 font-medium">{t.title}</td>
              <td className="px-4 py-3 text-muted-foreground">{pipelines.find((p) => p.id === t.pipelineId)?.name ?? "—"}</td>
              <td className="px-4 py-3 text-muted-foreground">{t.assigneeName ?? "—"}</td>
              <td className="px-4 py-3">{priorityLabel(t.priority)}</td>
              <td className="px-4 py-3">{formatDate(t.dueDate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
