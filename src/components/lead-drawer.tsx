import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { X, Loader2, Check, Maximize2, MoreVertical, Phone, MessageCircle, Plus, Calendar, Ban, Edit2, Mail, Instagram, Globe, Target, Link as LinkIcon, Tag, User, Hash, Share2 } from "lucide-react";
import { workspaceQuery } from "@/components/app-shell";
import { PriorityBadge, formatDateTime, relativeTime } from "@/components/ui-bits";
import { addLeadNote, completeTask, getLead, listLossReasons, moveLeadStage, updateLead, createTask } from "@/lib/crm.functions";
import { rescheduleMeeting, setAppointmentStatus } from "@/lib/scheduling.functions";
import { WhatsappButton } from "@/components/whatsapp-button";
import { DealValueField, DeleteLeadButton } from "@/components/lead-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { STAGE_DOT } from "@/lib/pipeline-config";
import { cn } from "@/lib/utils";

const CLASSIFICATION_DOT: Record<string, string> = {
  quente: "bg-emerald-500",
  morno: "bg-orange-500",
  frio: "bg-sky-500",
  nurture: "bg-sky-500",
  desqualificado: "bg-rose-500",
};

function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function Field({ label, value, icon: Icon }: { label: string; value?: string | number | null | undefined; icon?: any }) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />}
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">{label}</p>
        <p className="mt-0.5 truncate text-[13px] text-foreground/80">{value === 0 ? "0" : value || "—"}</p>
      </div>
    </div>
  );
}

function EditableField({
  label,
  value,
  leadId,
  field,
  icon: Icon,
  type = "text",
  whatsappButton,
}: {
  label: string;
  value: string | null | undefined;
  leadId: string;
  field: "name" | "company" | "whatsapp" | "email" | "instagram" | "source" | "utm_campaign" | "utm_medium" | "utm_content" | "utm_source" | "utm_term";
  icon?: any;
  type?: string;
  whatsappButton?: React.ReactNode;
}) {
  const queryClient = useQueryClient();
  const update = useServerFn(updateLead);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? "");

  const mutation = useMutation({
    mutationFn: () => update({ data: { id: leadId, patch: { [field]: draft.trim() || null } as never } }),
    onSuccess: () => {
      toast.success("Lead atualizado");
      setEditing(false);
      queryClient.invalidateQueries();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (editing) {
    return (
      <div className="flex items-start gap-3 min-w-0">
        {Icon && <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">{label}</p>
          <div className="flex items-center gap-1.5">
            <Input autoFocus type={type} className="h-7 text-xs" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <Button size="sm" className="h-7 px-2 text-[10px]" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              OK
            </Button>
            <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditing(false)}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 w-full group">
      <button
        type="button"
        className="flex items-start gap-3 min-w-0 text-left hover:opacity-80 transition-opacity flex-1"
        onClick={() => {
          setDraft(value ?? "");
          setEditing(true);
        }}
        title="Editar"
      >
        {Icon && (
          <Icon className={cn(
            "mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60",
            field === 'whatsapp' && value && "text-emerald-500"
          )} />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">{label}</p>
          <p className="mt-0.5 truncate text-[13px] text-foreground/80 group-hover:text-primary transition-colors">
            {value || "—"}
          </p>
        </div>
      </button>
      {whatsappButton}
    </div>
  );
}

export function LeadDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchLead = useServerFn(getLead);
  const move = useServerFn(moveLeadStage);
  const done = useServerFn(completeTask);
  const note = useServerFn(addLeadNote);
  const fetchReasons = useServerFn(listLossReasons);
  const reschedule = useServerFn(rescheduleMeeting);
  const setStatus = useServerFn(setAppointmentStatus);
  const add = useServerFn(createTask);

  const workspace = useQuery(workspaceQuery);
  const { data, isLoading } = useQuery({ queryKey: ["lead", id], queryFn: () => fetchLead({ data: { id } }) });
  const reasons = useQuery({ queryKey: ["loss-reasons"], queryFn: () => fetchReasons() });

  const [noteText, setNoteText] = useState("");
  const [newSlot, setNewSlot] = useState("");
  const [stageOpen, setStageOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [lossOpen, setLossOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState("");

  const invalidate = () => queryClient.invalidateQueries();

  const moveMutation = useMutation({
    mutationFn: (vars: { stageId: string; lossReasonId?: string }) =>
      move({ data: { leadId: id, stageId: vars.stageId, lossReasonId: vars.lossReasonId ?? null } }),
    onSuccess: () => {
      toast.success("Etapa atualizada");
      setStageOpen(false);
      setLossOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const taskMutation = useMutation({
    mutationFn: () => add({ data: { leadId: id, title: taskTitle, dueAt: new Date(taskDue).toISOString() } }),
    onSuccess: () => {
      toast.success("Tarefa criada");
      setTaskOpen(false);
      setTaskTitle("");
      setTaskDue("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const doneMutation = useMutation({
    mutationFn: (taskId: string) => done({ data: { id: taskId } }),
    onSuccess: () => {
      toast.success("Ação concluída");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const noteMutation = useMutation({
    mutationFn: () => note({ data: { leadId: id, note: noteText.trim() } }),
    onSuccess: () => {
      toast.success("Observação adicionada");
      setNoteText("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { appointmentId: string; status: "confirmed" | "completed" | "no_show" | "cancelled" }) =>
      setStatus({ data: vars }),
    onSuccess: () => {
      toast.success("Reunião atualizada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rescheduleMutation = useMutation({
    mutationFn: (appointmentId: string) => reschedule({ data: { appointmentId, startsAt: new Date(newSlot).toISOString() } }),
    onSuccess: () => {
      toast.success("Reunião remarcada");
      setNewSlot("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lead = data?.lead;
  const stages = workspace.data?.stages ?? [];
  const currentStage = stages.find((s) => s.id === lead?.stage_id);
  const openTasks = (data?.tasks ?? []).filter((t) => t.status === "pending");
  const notes = (data?.activities ?? []).filter((a) => a.type === "note");
  const appointment = (data?.appointments ?? []).find((a) => a.status !== "cancelled") ?? data?.appointments?.[0];
  const submission = data?.detailedSubmissions?.[0];

  const handleDisqualify = () => {
    const lostStage = stages.find((s) => s.key === "perdido");
    if (!lostStage) {
      toast.error("Etapa 'Perdido' não configurada");
      return;
    }
    setLossOpen(true);
  };


  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-foreground/20 backdrop-blur-[1px]" onClick={onClose}>
      <div
        className="flex h-full w-full flex-col bg-card shadow-2xl sm:max-w-[540px]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Detalhes do lead"
      >
        {isLoading || !lead ? (
          <div className="space-y-4 p-6">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            {/* Header Fixo */}
            <div className="flex shrink-0 flex-col border-b border-border bg-card">
              <div className="flex items-center justify-between p-4 pb-2">
                <div className="flex items-center gap-3 overflow-hidden">
                  <h2 className="truncate text-xl font-bold tracking-tight">{lead.name}</h2>
                  <div className="flex items-center gap-2">
                    {currentStage?.key === 'perdido' && (
                      <span className="flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 uppercase">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                        Desqualificado
                      </span>
                    )}
                    <span className="rounded-full bg-muted/50 px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground uppercase">
                      Score {lead.score ?? 0}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => toast.info("Edição completa em breve")}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => toast.info("Expandir — Em breve")}>
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon" variant="ghost" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={onClose}>Fechar</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onClose}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center gap-4 px-4 pb-4 text-[11px] text-muted-foreground/70">
                <div className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5" />
                  <span>{lead.source || "Origem não identificada"}</span>
                </div>
                {lead.utm_campaign && (
                  <div className="flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5" />
                    <span>{lead.utm_campaign}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Criado em {formatDateTime(lead.created_at)}</span>
                </div>
              </div>
            </div>

            {/* Conteúdo Scrollável */}
            <Tabs defaultValue="resumo" className="flex min-h-0 flex-1 flex-col">
              <TabsList className="mx-4 mt-3 flex w-auto flex-wrap justify-start gap-1">
                <TabsTrigger value="resumo">Resumo</TabsTrigger>
                <TabsTrigger value="quiz">Respostas do Quiz</TabsTrigger>
                <TabsTrigger value="atividades">Atividades</TabsTrigger>
                <TabsTrigger value="marketing">Marketing</TabsTrigger>
                <TabsTrigger value="historico">Histórico</TabsTrigger>
                <TabsTrigger value="reuniao">Reunião</TabsTrigger>
              </TabsList>

              <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-24">
                {/* RESUMO */}
                <TabsContent value="resumo" className="mt-0">
                  <div className="grid grid-cols-[45fr_1px_55fr] gap-0">
                    {/* Coluna Esquerda: Contato/Informações (~45%) */}
                    <div className="space-y-6 py-2 pr-6">
                      <section className="space-y-5">
                        <EditableField
                          label="WhatsApp"
                          value={lead.whatsapp}
                          leadId={lead.id}
                          field="whatsapp"
                          icon={MessageCircle}
                          whatsappButton={lead.whatsapp ? <WhatsappButton leadId={lead.id} size="icon" className="h-7 w-7" /> : null}
                        />
                        <EditableField label="E-mail" value={lead.email} leadId={lead.id} field="email" icon={Mail} />
                        <EditableField label="Instagram" value={lead.instagram} leadId={lead.id} field="instagram" icon={Instagram} />
                        <EditableField label="Origem" value={lead.source} leadId={lead.id} field="source" icon={Globe} />
                        <EditableField label="Campanha" value={lead.utm_campaign} leadId={lead.id} field="utm_campaign" icon={Target} />
                      </section>

                      <section className="space-y-4 pt-4 border-t border-border/50">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">UTMs</p>
                        <div className="grid gap-x-4 gap-y-3">
                          <Field label="Source" value={lead.utm_source} icon={Globe} />
                          <Field label="Medium" value={lead.utm_medium} icon={Share2} />
                          <Field label="Campaign" value={lead.utm_campaign} icon={Target} />
                          <Field label="Content" value={lead.utm_content} icon={Hash} />
                          <Field label="Term" value={lead.utm_term} icon={Tag} />
                        </div>
                      </section>
                    </div>

                    {/* Separador Vertical */}
                    <div className="w-[1px] bg-border/50" />

                    {/* Coluna Direita: Cards Comerciais (~55%) */}
                    <div className="space-y-4 py-2 pl-6">
                      {/* Responsável */}
                      <div className="rounded-lg border border-border/50 bg-card p-3 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Responsável</p>
                        <div className="mt-3 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold overflow-hidden border border-border/50">
                              {initials(data.owner?.full_name ?? data.owner?.email)}
                            </div>
                            <p className="text-[13px] font-medium text-foreground/80 truncate max-w-[120px]">
                              {data.owner?.full_name ?? data.owner?.email ?? "Não atribuído"}
                            </p>
                          </div>
                          <Button variant="outline" size="sm" className="h-7 px-2 text-[10px]" onClick={() => toast.info("Em breve: Alterar responsável")}>
                            Alterar
                          </Button>
                        </div>
                      </div>

                      {/* Reunião */}
                      <div className="rounded-lg border border-border/50 bg-card p-3 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Reunião</p>
                        {appointment ? (
                          <div className="mt-2 space-y-1">
                            <p className="text-[13px] font-bold text-foreground/90">{formatDateTime(appointment.starts_at)}</p>
                            <p className="text-[11px] text-muted-foreground/70">
                              Duração: {Math.round((new Date(appointment.ends_at).getTime() - new Date(appointment.starts_at).getTime()) / 60000)} min
                            </p>
                            <Button variant="link" size="sm" className="h-auto p-0 mt-1 text-[11px] text-primary" onClick={() => navigate({ to: '/agenda' })}>
                              Ver no calendário
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-2 text-[12px] text-muted-foreground italic">Nenhuma reunião agendada</p>
                        )}
                      </div>

                      {/* Valor do Cliente */}
                      <div className="rounded-lg border border-border/50 bg-card p-3 shadow-sm">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Valor do Cliente</p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="text-lg font-bold text-foreground/90 tracking-tight">
                            <DealValueField leadId={lead.id} value={lead.deal_value} />
                          </div>
                        </div>
                      </div>

                      {/* Próxima Ação */}
                      <div className="rounded-lg border border-border/50 bg-card p-3 shadow-sm relative">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Próxima Ação</p>
                        {lead.next_action ? (
                          <div className="mt-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[13px] font-medium text-foreground/80 leading-snug">{lead.next_action}</p>
                              {lead.next_action_at && <PriorityBadge dueAt={lead.next_action_at} />}
                            </div>
                            <div className="flex flex-col gap-0.5">
                              {lead.next_action_at && (
                                <p className="text-[11px] text-muted-foreground/70">
                                  Data: {formatDateTime(lead.next_action_at)}
                                </p>
                              )}
                              <p className="text-[11px] text-muted-foreground/70">
                                Responsável: {data.owner?.full_name ?? "Sistema"}
                              </p>
                            </div>
                            <Button variant="outline" size="sm" className="w-full h-8 text-[11px] mt-1" onClick={() => toast.info("Ação concluída")}>
                              Marcar como concluída
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-2 text-[12px] text-muted-foreground italic">Nenhuma ação pendente</p>
                        )}
                      </div>
                      
                      {/* Seletor de Etapa (Movido para card compacto) */}
                      <div className="rounded-lg border border-border/50 bg-card p-3 shadow-sm relative">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Etapa do Funil</p>
                        <div className="mt-3">
                          <button
                            type="button"
                            onClick={() => setStageOpen((v) => !v)}
                            className="flex w-full items-center justify-between rounded-md border border-border/50 bg-background px-3 py-1.5 text-[13px] hover:bg-muted transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <span className={cn("h-1.5 w-1.5 rounded-full", STAGE_DOT[currentStage?.color ?? "slate"])} />
                              <span className="font-medium text-foreground/80">{currentStage?.name ?? "Sem etapa"}</span>
                            </div>
                            <span className="text-muted-foreground/50 text-[10px]">▼</span>
                          </button>
                        </div>
                        {stageOpen && (
                          <div className="absolute left-0 right-0 top-full z-20 mt-1 rounded-md border border-border bg-popover p-1 shadow-xl">
                            {stages.map((s) => (
                              <button
                                key={s.id}
                                onClick={() => moveMutation.mutate({ stageId: s.id })}
                                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-[12px] hover:bg-muted text-left transition-colors"
                              >
                                <span className={cn("h-1.5 w-1.5 rounded-full", STAGE_DOT[s.color ?? "slate"])} />
                                {s.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </TabsContent>

                {/* QUIZ */}
                <TabsContent value="quiz" className="mt-0">
                  <div className="grid grid-cols-[1fr_220px] gap-6">
                    <div className="space-y-4">
                      {(data.detailedSubmissions ?? []).length === 0 ? (
                        <p className="text-sm text-muted-foreground italic">Este lead não respondeu nenhum formulário.</p>
                      ) : (
                        data.detailedSubmissions.map((s) => (
                          <div key={s.id} className="space-y-4">
                            <div className="border-b border-border pb-2">
                              <p className="text-sm font-bold text-primary">{s.quizName}</p>
                              <div className="mt-1 flex items-center gap-3 text-[10px] text-muted-foreground uppercase font-semibold">
                                <span>{formatDateTime(s.created_at)}</span>
                                <span>Score {s.score}{s.maxScore ? `/${s.maxScore}` : ""}</span>
                                {s.classification && <span className="text-primary">{s.classification}</span>}
                              </div>
                            </div>
                            <div className="space-y-4">
                              {s.items.map((item, i) => (
                                <div key={i} className="space-y-1">
                                  <p className="text-[11px] font-medium text-muted-foreground/80">{item.question}</p>
                                  <p className={cn("text-sm font-medium leading-relaxed", !item.answer && "text-muted-foreground italic text-xs")}>
                                    {item.answer || "Não respondida"}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="border-l border-border pl-6 space-y-5">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Atividades Recentes</p>
                      </div>
                      
                      <div className="relative space-y-6 before:absolute before:inset-y-0 before:left-[3px] before:w-[1px] before:bg-border/50">
                        {(data.activities ?? []).slice(0, 5).map((a) => (
                          <div key={a.id} className="relative pl-6">
                            <span className="absolute left-0 top-1 h-[7px] w-[7px] rounded-full bg-primary ring-[3px] ring-background" />
                            <div className="space-y-0.5">
                              <p className="text-[12px] font-semibold text-foreground/90 leading-tight">{a.title}</p>
                              {a.description && (
                                <p className="text-[11px] text-muted-foreground/70 line-clamp-2 leading-relaxed">
                                  {a.description}
                                </p>
                              )}
                              <div className="flex items-center gap-2 mt-1">
                                <p className="text-[10px] text-muted-foreground/50 font-medium">
                                  {formatDateTime(a.created_at)}
                                </p>
                                <span className="text-[10px] text-muted-foreground/30">•</span>
                                <p className="text-[10px] text-muted-foreground/50 font-medium">
                                  {a.type === 'system' ? 'Sistema' : (data.owner?.full_name ?? 'Usuário')}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full text-[10px] h-7 font-semibold text-muted-foreground hover:text-primary transition-colors" 
                        onClick={() => toast.info("Timeline completa na aba Histórico")}
                      >
                        Ver todas atividades
                      </Button>
                    </div>
                  </div>
                </TabsContent>

                {/* ATIVIDADES */}
                <TabsContent value="atividades" className="mt-0 space-y-5">
                  <section>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observações</p>
                    <Textarea
                      placeholder="Adicionar observação..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="min-h-[80px]"
                    />
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={!noteText.trim() || noteMutation.isPending}
                      onClick={() => noteMutation.mutate()}
                    >
                      {noteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Adicionar
                    </Button>
                    <div className="mt-3 space-y-2">
                      {notes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma observação registrada.</p>}
                      {notes.map((n) => (
                        <div key={n.id} className="rounded-lg border border-border p-3 text-sm">
                          <p className="whitespace-pre-wrap break-words">{n.description}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{formatDateTime(n.created_at)}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                </TabsContent>

                {/* HISTÓRICO */}
                <TabsContent value="historico" className="mt-0">
                  <ol className="space-y-4 border-l border-border pl-4">
                    {(data.activities ?? []).map((a) => (
                      <li key={a.id} className="relative text-sm">
                        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-primary" />
                        <p className="font-medium">{a.title}</p>
                        {a.description && a.type === "note" && (
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-muted-foreground">{a.description}</p>
                        )}
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(a.created_at)} · {relativeTime(a.created_at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </TabsContent>

                {/* MARKETING */}
                <TabsContent value="marketing" className="mt-0">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Source" value={lead.utm_source ?? lead.source} />
                    <Field label="Medium" value={lead.utm_medium} />
                    <Field label="Campaign" value={lead.utm_campaign} />
                    <Field label="Content" value={lead.utm_content} />
                    <Field label="Term" value={lead.utm_term} />
                    <Field label="FBCLID" value={lead.fbclid} />
                    <Field label="GCLID" value={lead.gclid} />
                    <Field label="Data de entrada" value={formatDateTime(lead.created_at)} />
                  </div>
                </TabsContent>

                {/* REUNIÃO */}
                <TabsContent value="reuniao" className="mt-0 space-y-4">
                  {!appointment ? (
                    <p className="text-sm text-muted-foreground">Nenhuma reunião agendada.</p>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="Data" value={new Date(appointment.starts_at).toLocaleDateString("pt-BR")} />
                        <Field label="Horário" value={new Date(appointment.starts_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} />
                        <Field label="Status" value={appointment.status} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ appointmentId: appointment.id, status: "confirmed" })}>Confirmar</Button>
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ appointmentId: appointment.id, status: "completed" })}>Realizada</Button>
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ appointmentId: appointment.id, status: "no_show" })}>No-show</Button>
                      </div>
                    </div>
                  )}
                </TabsContent>
              </div>
            </Tabs>

            {/* Footer Fixo */}
            <div className="mt-auto flex shrink-0 items-center justify-between gap-2 border-t border-border/50 bg-background p-4 shadow-[0_-4px_12px_rgba(0,0,0,0.03)]">
              <div className="flex flex-1 items-center gap-2">
                <WhatsappButton 
                  leadId={lead.id} 
                  className="h-9 flex-1 bg-white hover:bg-muted text-foreground border-border/50 shadow-sm text-xs font-semibold" 
                  showText
                  iconOnly={false}
                />
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 flex-1 bg-white hover:bg-muted text-foreground border-border/50 shadow-sm text-xs font-semibold" 
                  asChild
                >
                  <a href={`tel:${lead.whatsapp || ""}`}><Phone className="mr-2 h-3.5 w-3.5 text-muted-foreground/70" /> Ligar</a>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 flex-1 bg-white hover:bg-muted text-foreground border-border/50 shadow-sm text-xs font-semibold"
                  onClick={() => setTaskOpen(true)}
                >
                  <Plus className="mr-2 h-3.5 w-3.5 text-muted-foreground/70" /> Tarefa
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-9 flex-1 bg-white hover:bg-muted text-foreground border-border/50 shadow-sm text-xs font-semibold"
                  onClick={() => navigate({ to: "/agenda" })}
                >
                  <Calendar className="mr-2 h-3.5 w-3.5 text-muted-foreground/70" /> Agenda
                </Button>
              </div>
              
              <Button 
                variant="destructive" 
                size="sm" 
                className="h-9 px-4 shadow-sm text-xs font-semibold bg-red-600 hover:bg-red-700"
                onClick={handleDisqualify}
              >
                <Ban className="mr-2 h-3.5 w-3.5" /> Desqualificar
              </Button>
            </div>
          </>
        )}
      </div>

      {/* Modais de Ação */}
      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Criar nova tarefa</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-1.5">
              <Label>Título da tarefa</Label>
              <Input placeholder="Ex.: Ligar para follow-up" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Prazo</Label>
              <Input type="datetime-local" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTaskOpen(false)}>Cancelar</Button>
            <Button disabled={!taskTitle || !taskDue || taskMutation.isPending} onClick={() => taskMutation.mutate()}>
              {taskMutation.isPending ? "Criando..." : "Criar tarefa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={lossOpen} onOpenChange={setLossOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Motivo da desqualificação</DialogTitle></DialogHeader>
          <div className="grid gap-2 py-4">
            {reasons.data?.map((r) => (
              <Button
                key={r.id}
                variant="outline"
                className="justify-start font-normal"
                onClick={() => moveMutation.mutate({ stageId: stages.find(s => s.key === 'perdido')?.id || '', lossReasonId: r.id })}
              >
                {r.name}
              </Button>
            ))}
            {(!reasons.data || reasons.data.length === 0) && (
              <Button
                variant="outline"
                className="justify-start font-normal"
                onClick={() => moveMutation.mutate({ stageId: stages.find(s => s.key === 'perdido')?.id || '' })}
              >
                Sem motivo específico
              </Button>
            )}



          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setLossOpen(false)}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
