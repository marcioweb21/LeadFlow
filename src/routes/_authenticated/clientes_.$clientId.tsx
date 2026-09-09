import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Archive,
  ArrowLeft,
  Columns3,
  Copy,
  FolderOpen,
  GripVertical,
  LayoutGrid,
  List as ListIconLucide,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState, relativeTime } from "@/components/ui-bits";
import { PipelineBoard } from "@/components/clients/pipeline-board";
import { ListTable } from "@/components/clients/list-table";
import { ListIcon } from "@/components/clients/list-icon";
import { ListDialog, type ListFormValue } from "@/components/clients/list-dialog";
import { MoveTaskDialog } from "@/components/clients/move-task-dialog";
import { NewTaskDialog } from "@/components/clients/new-task-dialog";
import { StatusManager } from "@/components/clients/status-manager";
import { DuplicateListDialog } from "@/components/clients/duplicate-list-dialog";
import { clientStatusLabel } from "@/lib/client-workspace";
import {
  createPipeline,
  deletePipeline,
  duplicatePipeline,
  getClientWorkspace,
  listClientAttachments,
  moveTaskToList,
  reorderPipelines,
  updatePipeline,
} from "@/lib/clients.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/clientes_/$clientId")({
  head: () => ({
    meta: [
      { title: "Espaço do cliente — Lead Flow" },
      { name: "description", content: "Ambiente operacional do cliente: listas, tarefas, arquivos e histórico." },
      { property: "og:title", content: "Espaço do cliente — Lead Flow" },
      { property: "og:description", content: "Listas, tarefas e entregas de cada cliente em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AppShell title="Clientes" subtitle="Espaço operacional do cliente">
      <ClientSpace />
    </AppShell>
  ),
});

type View = { kind: "overview" | "files" } | { kind: "list"; id: string };

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR");
}

function ClientSpace() {
  const { clientId } = Route.useParams();
  const queryClient = useQueryClient();
  const fetchWorkspace = useServerFn(getClientWorkspace);
  const fetchFiles = useServerFn(listClientAttachments);
  const newList = useServerFn(createPipeline);
  const patchList = useServerFn(updatePipeline);
  const dropList = useServerFn(deletePipeline);
  const copyList = useServerFn(duplicatePipeline);
  const reorder = useServerFn(reorderPipelines);
  const moveTask = useServerFn(moveTaskToList);

  const [view, setView] = useState<View>({ kind: "overview" });
  const [mode, setMode] = useState<"list" | "board">("board");
  const [taskDialog, setTaskDialog] = useState(false);
  const [listDialog, setListDialog] = useState<{ mode: "create" | "edit"; id?: string; initial?: Partial<ListFormValue> } | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const [duplicating, setDuplicating] = useState<{ id: string; name: string } | null>(null);
  const [statusList, setStatusList] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ id: string; title: string } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["client-workspace", clientId],
    queryFn: () => fetchWorkspace({ data: { clientId } }),
  });
  const files = useQuery({
    queryKey: ["client-files", clientId],
    queryFn: () => fetchFiles({ data: { clientId } }),
    enabled: view.kind === "files",
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["client-workspace", clientId] });
    queryClient.invalidateQueries({ queryKey: ["client-board"] });
  };
  const run = useMutation({
    mutationFn: async (action: () => Promise<unknown>) => action(),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) return <p className="p-6 text-sm text-muted-foreground">Carregando…</p>;

  const client = data.client;
  const lists = data.pipelines;
  const current = view.kind === "list" ? lists.find((l) => l.id === view.id) ?? null : null;
  const onDropList = (targetId: string) => {
    if (!dragId || dragId === targetId) return setDragId(null);
    const ids = lists.map((l) => l.id).filter((id) => id !== dragId);
    ids.splice(lists.findIndex((l) => l.id === targetId), 0, dragId);
    run.mutate(() => reorder({ data: { ids } }));
    setDragId(null);
  };

  return (
    <div className="space-y-5">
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
        <div className="flex w-full gap-2 sm:w-auto">
          <Button className="flex-1 sm:flex-none" onClick={() => setTaskDialog(true)} disabled={lists.length === 0}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
          </Button>
          <Button className="flex-1 sm:flex-none" variant="outline" onClick={() => setListDialog({ mode: "create" })}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova lista
          </Button>
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        {/* Navegação do espaço do cliente */}
        <aside className="space-y-4">
          <nav className="space-y-1">
            <SideItem active={view.kind === "overview"} onClick={() => setView({ kind: "overview" })}>
              <LayoutGrid className="h-4 w-4" /> Visão geral
            </SideItem>
            <SideItem active={view.kind === "files"} onClick={() => setView({ kind: "files" })}>
              <FolderOpen className="h-4 w-4" /> Arquivos
            </SideItem>
          </nav>

          <div>
            <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Listas</p>
            <div className="space-y-1">
              {lists.map((l) => (
                <div
                  key={l.id}
                  draggable
                  onDragStart={() => setDragId(l.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDropList(l.id)}
                  className={cn(
                    "group flex items-center gap-1 rounded-lg px-1.5 py-1 transition",
                    view.kind === "list" && view.id === l.id ? "bg-primary/8" : "hover:bg-muted/60",
                  )}
                >
                  <GripVertical className="h-3.5 w-3.5 cursor-grab text-muted-foreground/50 opacity-0 group-hover:opacity-100" />
                  <button
                    className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-sm"
                    onClick={() => setView({ kind: "list", id: l.id })}
                  >
                    <ListIcon name={l.icon} color={l.color} />
                    <span className="truncate">{l.name}</span>
                    <span className="ml-auto text-xs tabular-nums text-muted-foreground">{l.tasks}</span>
                  </button>
                  <ListMenu
                    canDelete={data.canDelete}
                    onEdit={() =>
                      setListDialog({
                        mode: "edit",
                        id: l.id,
                        initial: { name: l.name, description: l.description ?? "", icon: l.icon, color: l.color },
                      })
                    }
                    onColumns={() => {
                      setView({ kind: "list", id: l.id });
                      setMode("list");
                    }}
                    onStatuses={() => setStatusList(l.id)}
                    onDuplicate={() => setDuplicating({ id: l.id, name: l.name })}
                    onArchive={() => run.mutate(() => patchList({ data: { pipelineId: l.id, patch: { archived_at: new Date().toISOString() } } }))}
                    onDelete={() => setRemoving({ id: l.id, name: l.name })}
                  />

                </div>
              ))}
              <button
                onClick={() => setListDialog({ mode: "create" })}
                className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted/60"
              >
                <Plus className="h-4 w-4" /> Nova lista
              </button>
            </div>
          </div>

          {data.archivedPipelines.length > 0 && (
            <div className="rounded-xl border bg-card p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Listas arquivadas</p>
              <ul className="space-y-1 text-sm">
                {data.archivedPipelines.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted-foreground">{p.name}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      title="Restaurar"
                      onClick={() => run.mutate(() => patchList({ data: { pipelineId: p.id, patch: { archived_at: null } } }))}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section className="min-w-0 space-y-5">
          {view.kind === "overview" && (
            <>
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
                {[
                  { label: "Listas", value: data.stats.lists },
                  { label: "Tarefas", value: data.stats.total },
                  { label: "Abertas", value: data.stats.open },
                  { label: "Atrasadas", value: data.stats.overdue },
                  { label: "Em andamento", value: data.stats.inProgress },
                  { label: "Concluídas", value: data.stats.done },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border bg-card p-4">
                    <p className="text-2xl font-semibold tabular-nums">{item.value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border bg-card p-5">
                  <p className="mb-3 text-sm font-semibold">Listas</p>
                  {lists.length === 0 ? (
                    <EmptyState title="Nenhuma lista" description="Crie a primeira lista para organizar a operação deste cliente." />
                  ) : (
                    <ul className="space-y-2">
                      {lists.map((l) => (
                        <li key={l.id}>
                          <button
                            onClick={() => setView({ kind: "list", id: l.id })}
                            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted/60"
                          >
                            <ListIcon name={l.icon} color={l.color} />
                            <span className="truncate">{l.name}</span>
                            <span className="ml-auto text-xs text-muted-foreground">
                              {l.tasks} abertas{l.overdue > 0 ? ` · ${l.overdue} atrasadas` : ""}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border bg-card p-5">
                  <p className="mb-3 text-sm font-semibold">Atividade recente</p>
                  {data.activity.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhuma atividade ainda.</p>
                  ) : (
                    <ul className="space-y-3">
                      {data.activity.slice(0, 10).map((a) => (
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
              </div>
            </>
          )}

          {view.kind === "files" && (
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

          {view.kind === "list" &&
            (current ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <ListIcon name={current.icon} color={current.color} className="h-5 w-5" />
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold">{current.name}</h2>
                      {current.description && <p className="truncate text-xs text-muted-foreground">{current.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border p-0.5">
                    <Button size="sm" variant={mode === "list" ? "secondary" : "ghost"} onClick={() => setMode("list")}>
                      <ListIconLucide className="mr-1.5 h-4 w-4" /> Lista
                    </Button>
                    <Button size="sm" variant={mode === "board" ? "secondary" : "ghost"} onClick={() => setMode("board")}>
                      <LayoutGrid className="mr-1.5 h-4 w-4" /> Quadro
                    </Button>
                  </div>
                </div>

                {mode === "list" ? (
                  <ListTable pipelineId={current.id} clientId={clientId} onMove={setMoving} />
                ) : (
                  <PipelineBoard pipelineId={current.id} clientId={clientId} onMove={setMoving} />
                )}
              </>
            ) : (
              <EmptyState title="Lista não encontrada" description="Selecione outra lista no menu lateral." />
            ))}
        </section>
      </div>

      {/* Criar / editar lista */}
      <ListDialog
        open={listDialog !== null}
        onOpenChange={(open) => !open && setListDialog(null)}
        mode={listDialog?.mode ?? "create"}
        initial={listDialog?.initial ?? {}}
        pending={run.isPending}
        onSubmit={(value) => {
          if (listDialog?.mode === "edit" && listDialog.id) {
            run.mutate(() =>
              patchList({
                data: {
                  pipelineId: listDialog.id!,
                  patch: { name: value.name, description: value.description || null, icon: value.icon, color: value.color },
                },
              }),
            );
          } else {
            run.mutate(async () => {
              const created = await newList({
                data: {
                  clientId,
                  name: value.name,
                  description: value.description || undefined,
                  icon: value.icon,
                  color: value.color,
                  template: value.template,
                  viewMode: "kanban",
                },
              });
              setView({ kind: "list", id: created.id });
              return created;
            });
          }
          setListDialog(null);
        }}
      />

      {/* Excluir lista */}
      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir lista?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Esta ação excluirá a lista “{removing?.name}” e suas tarefas. Essa ação não poderá ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const target = removing;
                if (!target) return;
                run.mutate(() => dropList({ data: { pipelineId: target.id } }));
                if (view.kind === "list" && view.id === target.id) setView({ kind: "overview" });
                setRemoving(null);
              }}
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Mover tarefa entre listas */}
      <MoveTaskDialog
        open={moving !== null}
        onOpenChange={(open) => !open && setMoving(null)}
        taskTitle={moving?.title ?? ""}
        currentListName={current?.name ?? data.tasks.find((t) => t.id === moving?.id)?.columnName ?? "—"}
        lists={lists.filter((l) => l.id !== current?.id).map((l) => ({ id: l.id, name: l.name, icon: l.icon, color: l.color }))}
        pending={run.isPending}
        onConfirm={(pipelineId) => {
          const target = moving;
          if (!target) return;
          run.mutate(async () => {
            const result = await moveTask({ data: { taskId: target.id, pipelineId } });
            toast.success("Tarefa movida");
            return result;
          });
          setMoving(null);
        }}
      />

      <NewTaskDialog
        open={taskDialog}
        onOpenChange={setTaskDialog}
        clientId={clientId}
        pipelines={lists.map((l) => ({ id: l.id, name: l.name }))}
        members={data.members}
        onCreated={invalidate}
      />

      {/* Status personalizados da lista */}
      {statusList && (
        <StatusManager open onOpenChange={(open) => !open && setStatusList(null)} pipelineId={statusList} />
      )}

      {/* Duplicar lista */}
      <DuplicateListDialog
        open={duplicating !== null}
        onOpenChange={(open) => !open && setDuplicating(null)}
        listName={duplicating?.name ?? ""}
        pending={run.isPending}
        onConfirm={(withTasks) => {
          const target = duplicating;
          if (!target) return;
          run.mutate(async () => {
            const created = await copyList({ data: { pipelineId: target.id, withTasks } });
            toast.success("Lista duplicada");
            return created;
          });
          setDuplicating(null);
        }}
      />

    </div>
  );
}

function SideItem({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition",
        active ? "bg-primary/8 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function ListMenu({
  canDelete,
  onEdit,
  onColumns,
  onStatuses,
  onDuplicate,
  onArchive,
  onDelete,
}: {
  canDelete: boolean;
  onEdit: () => void;
  onColumns: () => void;
  onStatuses: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onEdit}>
          <Pencil className="mr-2 h-4 w-4" /> Renomear e editar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onColumns}>
          <Columns3 className="mr-2 h-4 w-4" /> Colunas e campos
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onStatuses}>
          <SlidersHorizontal className="mr-2 h-4 w-4" /> Status
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onDuplicate}>
          <Copy className="mr-2 h-4 w-4" /> Duplicar
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onArchive}>
          <Archive className="mr-2 h-4 w-4" /> Arquivar
        </DropdownMenuItem>

        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={onDelete}>
              <Trash2 className="mr-2 h-4 w-4" /> Excluir
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
