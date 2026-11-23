import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  RotateCcw,
  Send,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import {
  fcAddNote,
  fcAddPhoto,
  fcChangeStatus,
  fcDeleteService,
  fcRemovePhoto,
  fcServiceDetail,
  fcToggleChecklist,
} from "@/lib/flowclean.functions";
import {
  EVENT_LABEL,
  FC_ROLE_LABEL,
  formatBRL,
  formatDate,
  formatTimeRange,
  statusLabel,
  type StoredStatus,
} from "@/lib/flowclean/shared";
import { uploadFcImage } from "@/components/flowclean/upload";
import {
  ErrorBlock,
  LoadingBlock,
  PersonAvatar,
  PhotoGallery,
  StatusBadge,
  combineLocal,
  mapsUrl,
  toDateInput,
  toTimeInput,
  whatsappUrl,
} from "@/components/flowclean/ui";
import { ServiceForm } from "@/components/flowclean/service-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

type Detail = Awaited<ReturnType<typeof fcServiceDetail>>;

function Card({
  title,
  icon: Icon,
  children,
  action,
}: {
  title: string;
  icon: typeof Clock;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="card-soft space-y-3 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Icon className="h-4 w-4 text-primary" /> {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Detalhes do serviço — usado pelo painel (admin/gestor) e pela área do
 * higienizador. O que cada papel pode fazer é decidido no servidor; aqui as
 * ações só aparecem quando fazem sentido para o papel e o status.
 */
export function ServiceDetail({
  serviceId,
  onDeleted,
}: {
  serviceId: string;
  onDeleted?: () => void;
}) {
  const queryClient = useQueryClient();
  const key = ["fc", "service", serviceId];
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: key,
    queryFn: () => fcServiceDetail({ data: { id: serviceId } }),
  });

  const changeStatus = useServerFn(fcChangeStatus);
  const toggle = useServerFn(fcToggleChecklist);
  const addPhoto = useServerFn(fcAddPhoto);
  const removePhoto = useServerFn(fcRemovePhoto);
  const addNote = useServerFn(fcAddNote);
  const del = useServerFn(fcDeleteService);

  const [postponing, setPostponing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [note, setNote] = useState("");
  const [photoKind, setPhotoKind] = useState<"before" | "after">("after");
  const [uploading, setUploading] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["fc"] });

  const statusMutation = useMutation({
    mutationFn: (input: {
      to: StoredStatus;
      newStart?: string;
      newEnd?: string;
      reason?: string;
    }) => changeStatus({ data: { id: serviceId, ...input } }),
    onSuccess: async (_r, v) => {
      toast.success(
        v.to === "in_progress"
          ? "Atendimento iniciado"
          : v.to === "finished"
            ? "Atendimento finalizado"
            : v.to === "postponed"
              ? "Serviço adiado"
              : "Status atualizado",
      );
      setPostponing(false);
      setConfirmFinish(false);
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: (v: { itemId: string; done: boolean }) => toggle({ data: { serviceId, ...v } }),
    onMutate: async (v) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Detail>(key);
      if (previous) {
        queryClient.setQueryData<Detail>(key, {
          ...previous,
          checklist: previous.checklist.map((i) =>
            i.id === v.itemId
              ? { ...i, done: v.done, done_at: v.done ? new Date().toISOString() : null }
              : i,
          ),
        });
      }
      return { previous };
    },
    onError: (e: Error, _v, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      toast.error(e.message);
    },
    onSettled: () => void refresh(),
  });

  const removePhotoMutation = useMutation({
    mutationFn: (photoId: string) => removePhoto({ data: { serviceId, photoId } }),
    onSuccess: async () => {
      toast.success("Foto removida");
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const noteMutation = useMutation({
    mutationFn: () => addNote({ data: { serviceId, body: note } }),
    onSuccess: async () => {
      setNote("");
      toast.success("Observação registrada");
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => del({ data: { id: serviceId } }),
    onSuccess: async () => {
      toast.success("Serviço excluído");
      await refresh();
      onDeleted?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stages = useMemo(() => {
    const map = new Map<string, Detail["checklist"]>();
    for (const item of data?.checklist ?? [])
      map.set(item.stage_name, [...(map.get(item.stage_name) ?? []), item]);
    return Array.from(map.entries());
  }, [data?.checklist]);

  if (isLoading) return <LoadingBlock />;
  if (error || !data) return <ErrorBlock error={error} onRetry={() => void refetch()} />;

  const { service, customer, viewerRole } = data;
  const isCleaner = viewerRole === "cleaner";
  const canManage = !isCleaner;
  const stored = service.status as StoredStatus;
  const total = data.checklist.length;
  const done = data.checklist.filter((i) => i.done).length;
  const requiredPending = data.checklist.filter((i) => i.required && !i.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const checklistEditable = stored !== "finished" && (stored === "in_progress" || canManage);
  const photosEditable = canManage || stored !== "finished";
  const busy = statusMutation.isPending;

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    let ok = 0;
    for (const [i, file] of list.entries()) {
      setUploading(`Enviando ${i + 1} de ${list.length}…`);
      try {
        const path = await uploadFcImage(file, "service", serviceId);
        await addPhoto({ data: { serviceId, path, kind: photoKind } });
        ok += 1;
      } catch (e) {
        toast.error((e as Error).message);
      }
    }
    setUploading(null);
    if (fileRef.current) fileRef.current.value = "";
    if (ok) {
      toast.success(ok === 1 ? "Foto adicionada" : `${ok} fotos adicionadas`);
      await refresh();
    }
  };

  const before = data.photos.filter((p) => p.kind === "before");
  const after = data.photos.filter((p) => p.kind === "after");
  const canRemove = (p: Detail["photos"][number]) => canManage || (p.mine && stored !== "finished");

  /* ---------- ações de status ---------- */
  const actions: React.ReactNode[] = [];
  if (stored === "not_started" || stored === "postponed") {
    actions.push(
      <Button
        key="start"
        disabled={busy}
        onClick={() => statusMutation.mutate({ to: "in_progress" })}
        className="flex-1 sm:flex-none"
      >
        <PlayCircle className="mr-1.5 h-4 w-4" /> Iniciar atendimento
      </Button>,
    );
  }
  if (stored === "in_progress") {
    actions.push(
      <Button
        key="finish"
        disabled={busy || requiredPending > 0}
        onClick={() => setConfirmFinish(true)}
        className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700 sm:flex-none"
        title={requiredPending > 0 ? "Conclua as tarefas obrigatórias do checklist" : undefined}
      >
        <CheckCircle2 className="mr-1.5 h-4 w-4" /> Finalizar atendimento
      </Button>,
    );
  }
  if (stored === "not_started" || stored === "in_progress" || stored === "postponed") {
    actions.push(
      <Button
        key="postpone"
        variant="outline"
        disabled={busy}
        onClick={() => setPostponing(true)}
        className="flex-1 sm:flex-none"
      >
        <PauseCircle className="mr-1.5 h-4 w-4" /> {stored === "postponed" ? "Reagendar" : "Adiar"}
      </Button>,
    );
  }
  if (stored === "finished" && canManage) {
    actions.push(
      <Button
        key="reopen"
        variant="outline"
        disabled={busy}
        onClick={() => statusMutation.mutate({ to: "in_progress", reason: "Reaberto" })}
      >
        <RotateCcw className="mr-1.5 h-4 w-4" /> Reabrir serviço
      </Button>,
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-24 sm:pb-6">
      {/* Cabeçalho */}
      <div className="card-soft flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold sm:text-xl">{service.service_type_name}</h1>
            <span key={service.effective_status} className="ui-pop-in inline-flex">
              <StatusBadge status={service.effective_status} />
            </span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatDate(service.scheduled_start, {
              weekday: "long",
              day: "2-digit",
              month: "long",
            })}{" "}
            · {formatTimeRange(service.scheduled_start, service.scheduled_end)}
            {service.status === "postponed" &&
              service.postponed_without_date &&
              " · aguardando nova data"}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="mr-1.5 h-4 w-4" /> Editar
            </Button>
            {viewerRole === "admin" && (
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>

      {actions.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex gap-2 border-t border-border bg-background/95 p-3 backdrop-blur sm:static sm:z-auto sm:flex-wrap sm:rounded-xl sm:border sm:bg-card sm:p-3">
          {actions}
          {stored === "in_progress" && requiredPending > 0 && (
            <p className="hidden self-center text-xs text-muted-foreground sm:block">
              Faltam {requiredPending} tarefa(s) obrigatória(s) para finalizar.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {/* Resumo */}
          <Card title="Resumo" icon={User}>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Cliente</dt>
                <dd className="font-medium">{customer?.name ?? "—"}</dd>
                {(service.customer_phone || customer?.phone) && (
                  <dd className="mt-1 flex flex-wrap gap-3 text-xs">
                    <a
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                      href={`tel:${service.customer_phone || customer?.phone}`}
                    >
                      <Phone className="h-3.5 w-3.5" /> {service.customer_phone || customer?.phone}
                    </a>
                    <a
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                      href={whatsappUrl((service.customer_phone || customer?.phone)!)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Data e horário</dt>
                <dd className="font-medium">
                  {formatDate(service.scheduled_start)} ·{" "}
                  {formatTimeRange(service.scheduled_start, service.scheduled_end)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">Endereço</dt>
                <dd className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="flex items-start gap-1.5 font-medium">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />{" "}
                    {service.address}
                  </span>
                  <a
                    href={mapsUrl(service.address, service.maps_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Abrir rota
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Tipo de serviço</dt>
                <dd className="font-medium">{service.service_type_name}</dd>
              </div>
              {!isCleaner && (
                <div>
                  <dt className="text-xs text-muted-foreground">Valor</dt>
                  <dd className="flex items-center gap-1.5 font-medium">
                    <Wallet className="h-3.5 w-3.5 text-muted-foreground" />{" "}
                    {formatBRL(service.price)}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-muted-foreground">Higienizador responsável</dt>
                <dd className="mt-0.5 flex items-center gap-2 font-medium">
                  {service.cleaner ? (
                    <>
                      <PersonAvatar
                        name={service.cleaner.full_name}
                        url={service.cleaner.photo_url}
                        className="h-6 w-6 text-[10px]"
                      />
                      {service.cleaner.full_name}
                    </>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">Não atribuído</span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Status atual</dt>
                <dd className="mt-0.5">
                  <StatusBadge status={service.effective_status} />
                </dd>
              </div>
            </dl>
            {service.description && (
              <div className="rounded-lg bg-muted/50 p-3 text-sm">
                <p className="text-xs font-medium text-muted-foreground">Descrição</p>
                <p className="mt-0.5 whitespace-pre-wrap">{service.description}</p>
              </div>
            )}
          </Card>

          {/* Checklist */}
          <Card
            title="Checklist"
            icon={CheckCircle2}
            action={
              <span className="text-xs font-medium tabular-nums text-muted-foreground">{pct}%</span>
            }
          >
            <div className="space-y-1.5">
              <Progress value={pct} className="h-2" />
              <p className="text-xs text-muted-foreground">
                {done} concluída(s) · {total - done} pendente(s)
                {requiredPending > 0 && ` · ${requiredPending} obrigatória(s) pendente(s)`}
              </p>
            </div>
            {!checklistEditable && stored !== "finished" && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                Inicie o atendimento para marcar as tarefas.
              </p>
            )}
            {total === 0 ? (
              <p className="text-sm text-muted-foreground">Este serviço não tem checklist.</p>
            ) : (
              <div className="space-y-4">
                {stages.map(([stage, items]) => (
                  <div key={stage} className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {stage}{" "}
                      <span className="font-normal normal-case">
                        ({items.filter((i) => i.done).length}/{items.length})
                      </span>
                    </p>
                    {items.map((item) => (
                      <label
                        key={item.id}
                        className={cn(
                          "flex items-start gap-3 rounded-lg px-2 py-2.5 transition",
                          checklistEditable ? "cursor-pointer hover:bg-muted/60" : "cursor-default",
                        )}
                      >
                        <Checkbox
                          checked={item.done}
                          disabled={!checklistEditable}
                          onCheckedChange={(v) =>
                            toggleMutation.mutate({ itemId: item.id, done: v === true })
                          }
                          className="mt-0.5 h-5 w-5"
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "text-sm",
                              item.done && "text-muted-foreground line-through",
                            )}
                          >
                            {item.label}
                          </span>
                          {!item.required && (
                            <span className="ml-1.5 text-[10px] uppercase text-muted-foreground">
                              opcional
                            </span>
                          )}
                          {item.done && item.done_at && (
                            <span className="block text-[11px] text-muted-foreground">
                              {new Date(item.done_at).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              {item.done_by_name && ` · ${item.done_by_name}`}
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Fotos */}
          <Card
            title="Fotos do serviço"
            icon={Camera}
            action={
              photosEditable && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={photoKind}
                    onChange={(e) => setPhotoKind(e.target.value as "before" | "after")}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                    aria-label="Tipo da foto"
                  >
                    <option value="before">Antes</option>
                    <option value="after">Resultado final</option>
                  </select>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => void uploadFiles(e.target.files)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={Boolean(uploading)}
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploading ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="mr-1.5 h-4 w-4" />
                    )}
                    {uploading ?? "Adicionar"}
                  </Button>
                </div>
              )
            }
          >
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Antes da higienização ({before.length})
                </p>
                <PhotoGallery
                  images={before.map((p) => ({ id: p.id, url: p.url, removable: canRemove(p) }))}
                  onRemove={(id) => removePhotoMutation.mutate(id)}
                  removingId={removePhotoMutation.isPending ? removePhotoMutation.variables : null}
                  emptyText="Nenhuma foto do estado inicial."
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Resultado final ({after.length})
                </p>
                <PhotoGallery
                  images={after.map((p) => ({ id: p.id, url: p.url, removable: canRemove(p) }))}
                  onRemove={(id) => removePhotoMutation.mutate(id)}
                  removingId={removePhotoMutation.isPending ? removePhotoMutation.variables : null}
                  emptyText="Nenhuma foto do resultado ainda."
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          {/* Observações */}
          <Card title="Observações" icon={MessageSquare}>
            {service.internal_notes && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
                <p className="text-xs font-medium text-muted-foreground">
                  Observações do agendamento
                </p>
                <p className="mt-0.5 whitespace-pre-wrap">{service.internal_notes}</p>
              </div>
            )}
            {data.notes.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma anotação ainda.</p>
            ) : (
              <ul className="space-y-2.5">
                {data.notes.map((n) => (
                  <li key={n.id} className="rounded-lg bg-muted/50 p-3">
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {n.author_name ?? "Usuário"}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-px text-[10px] font-medium",
                          n.author_role === "cleaner"
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {FC_ROLE_LABEL[n.author_role]}
                      </span>
                      ·{" "}
                      {new Date(n.created_at).toLocaleString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-2">
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Adicionar observação…"
                maxLength={4000}
              />
              <Button
                size="sm"
                disabled={!note.trim() || noteMutation.isPending}
                onClick={() => noteMutation.mutate()}
              >
                {noteMutation.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-1.5 h-4 w-4" />
                )}
                Registrar
              </Button>
            </div>
          </Card>

          {/* Histórico */}
          {canManage && (
            <Card title="Histórico" icon={History}>
              {data.events.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sem registros.</p>
              ) : (
                <ol className="relative space-y-3 border-l border-border pl-4">
                  {data.events.map((e) => (
                    <li key={e.id} className="relative">
                      <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                      <p className="text-sm font-medium">
                        {EVENT_LABEL[e.event_type] ?? e.event_type}
                      </p>
                      <p className="text-xs text-muted-foreground">{describeEvent(e)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {e.user_name && ` · ${e.user_name}`}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
        </div>
      </div>

      {postponing && (
        <PostponeDialog
          initialStart={service.scheduled_start}
          initialEnd={service.scheduled_end}
          pending={busy}
          onClose={() => setPostponing(false)}
          onConfirm={(v) => statusMutation.mutate({ to: "postponed", ...v })}
        />
      )}

      {editing && (
        <Dialog open onOpenChange={(o) => !o && setEditing(false)}>
          <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Editar serviço</DialogTitle>
            </DialogHeader>
            <ServiceForm
              initial={service}
              onDone={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      <AlertDialog open={confirmFinish} onOpenChange={setConfirmFinish}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finalizar atendimento?</AlertDialogTitle>
            <AlertDialogDescription>
              {after.length === 0
                ? "Ainda não há fotos do resultado final. Você pode finalizar mesmo assim ou adicionar as fotos antes."
                : "O checklist ficará disponível apenas para consulta."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                statusMutation.mutate({ to: "finished" });
              }}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Finalizar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir serviço?</AlertDialogTitle>
            <AlertDialogDescription>
              O serviço, o checklist, as fotos e o histórico serão apagados definitivamente. Esta
              ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                deleteMutation.mutate();
              }}
            >
              Excluir definitivamente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function describeEvent(e: Detail["events"][number]) {
  switch (e.event_type) {
    case "status_changed":
      return `${statusLabel(e.from_value)} → ${statusLabel(e.to_value)}${e.details["reason"] ? ` · ${e.details["reason"]}` : ""}`;
    case "rescheduled":
      return `${e.from_value ? new Date(e.from_value).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"} → ${
        e.to_value
          ? new Date(e.to_value).toLocaleString("pt-BR", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "—"
      }`;
    case "cleaner_changed":
      return `${e.from_label ?? "Ninguém"} → ${e.to_label ?? "Ninguém"}`;
    case "checklist_item":
      return `${e.to_value === "done" ? "Concluída" : "Desmarcada"}: ${e.details["item"] ?? ""}`;
    case "photo_added":
    case "photo_removed":
      return (e.to_value ?? e.from_value) === "after" ? "Resultado final" : "Antes da higienização";
    case "created":
      return "Checklist padrão gerado";
    default:
      return "";
  }
}

function PostponeDialog({
  initialStart,
  initialEnd,
  pending,
  onClose,
  onConfirm,
}: {
  initialStart: string;
  initialEnd: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: (v: { newStart?: string; newEnd?: string; reason?: string }) => void;
}) {
  const [withDate, setWithDate] = useState(true);
  const [date, setDate] = useState(toDateInput(initialStart));
  const [start, setStart] = useState(toTimeInput(initialStart));
  const [end, setEnd] = useState(toTimeInput(initialEnd));
  const [reason, setReason] = useState("");
  const invalid = withDate && (!date || !start || !end || end <= start);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Adiar serviço</DialogTitle>
          <DialogDescription>
            O atraso passa a ser calculado pela nova data, nunca pela anterior.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={withDate ? "default" : "outline"}
              onClick={() => setWithDate(true)}
            >
              <CalendarClock className="mr-1.5 h-4 w-4" /> Nova data
            </Button>
            <Button
              type="button"
              variant={!withDate ? "default" : "outline"}
              onClick={() => setWithDate(false)}
            >
              Sem data definida
            </Button>
          </div>
          {withDate && (
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3 space-y-1">
                <Label htmlFor="p-date">Data</Label>
                <Input
                  id="p-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="p-start">Início</Label>
                <Input
                  id="p-start"
                  type="time"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="p-end">Término</Label>
                <Input
                  id="p-end"
                  type="time"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </div>
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="p-reason">Motivo</Label>
            <Textarea
              id="p-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              placeholder="Ex.: cliente pediu para remarcar"
            />
          </div>
          {withDate && end <= start && (
            <p className="text-xs text-destructive">O término precisa ser depois do início.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={invalid || pending}
            onClick={() =>
              onConfirm({
                ...(withDate
                  ? { newStart: combineLocal(date, start), newEnd: combineLocal(date, end) }
                  : {}),
                ...(reason.trim() ? { reason: reason.trim() } : {}),
              })
            }
          >
            {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Confirmar adiamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
