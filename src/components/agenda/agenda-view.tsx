import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { 
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  Search, 
  User, 
  Filter, 
  MapPin, 
  Building2, 
  Layout, 
  Video, 
  Tag, 
  MoreHorizontal,
  Mail,
  Phone,
  Clock,
  ExternalLink,
  MessageSquare,
  CheckCircle2,
  CalendarCheck2,
  XCircle,
  AlertCircle,
  UserPlus,
  ArrowRight
} from "lucide-react";
import { 
  format, 
  addDays, 
  startOfWeek, 
  addWeeks, 
  subWeeks, 
  isSameDay, 
  parseISO,
  eachDayOfInterval,
  startOfDay,
  setHours,
  setMinutes,
  isSameHour,
  addHours,
  set
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { 
  listAgendaAppointments, 
  getAvailableSlots, 
  getCalendarSettings,
  listTodayActions,
  markMeetingNoShow,
  saveMeetingResult,
  updateMeetingAssignee
} from "@/lib/agenda.functions";
import { rescheduleMeeting, setAppointmentStatus } from "@/lib/scheduling.functions";
import { workspaceQuery } from "@/components/app-shell";
import { LeadDrawer } from "@/components/lead-drawer";

import { toast } from "sonner";
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle,
  SheetDescription,
  SheetFooter
} from "@/components/ui/sheet";
import { formatDateTime } from "@/components/ui-bits";
import { WhatsappButton } from "@/components/whatsapp-button";
import { 
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  DragEndEvent,
  DragStartEvent
} from "@dnd-kit/core";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled: { label: "Agendada", color: "bg-blue-100 text-blue-700 border-blue-200" },
  confirmed: { label: "Confirmada", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  rescheduled: { label: "Reagendada", color: "bg-amber-100 text-amber-700 border-amber-200" },
  in_progress: { label: "Em andamento", color: "bg-indigo-100 text-indigo-700 border-indigo-200" },
  completed: { label: "Realizada", color: "bg-slate-100 text-slate-700 border-slate-200" },
  no_show: { label: "No-show", color: "bg-rose-100 text-rose-700 border-rose-200" },
  cancelled: { label: "Cancelada", color: "bg-rose-100 text-rose-700 border-rose-200" },
};

const TYPE_MAP: Record<string, string> = {
  comercial: "Reunião comercial",
  diagnostico: "Diagnóstico",
  apresentacao: "Apresentação",
  follow_up: "Follow-up",
  outro: "Outro",
};

export function AgendaView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"day" | "week">("week");
  const [filters, setFilters] = useState({
    ownerId: "all",
    status: "all",
    type: "all",
    pipelineId: "all",
    source: "all",
    onlyMine: false,
    search: "",
  });
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [leadDrawerId, setLeadDrawerId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [pendingReschedule, setPendingReschedule] = useState<{
    appointmentId: string;
    newStartsAt: string;
    oldStartsAt: string;
  } | null>(null);

  const queryClient = useQueryClient();
  const rescheduleFn = useServerFn(rescheduleMeeting);
  const { data: workspace } = useQuery(workspaceQuery);
  
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = addDays(weekStart, 6);
  
  const queryRange = useMemo(() => ({
    startDate: startOfDay(weekStart).toISOString(),
    endDate: addDays(startOfDay(weekEnd), 1).toISOString(),
  }), [weekStart, weekEnd]);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ["agenda-appointments", queryRange, filters],
    queryFn: () => listAgendaAppointments({
      data: {
        ...queryRange,
        ...filters
      }
    }),
  });

  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const hours = Array.from({ length: 15 }, (_, i) => i + 7); // 07:00 to 21:00

  const filteredAppointments = useMemo(() => {
    if (!appointments) return [];
    if (!filters.search) return appointments;
    const s = filters.search.toLowerCase();
    return (appointments as any[]).filter(a => 
      a.leads?.name?.toLowerCase().includes(s) || 
      a.leads?.company?.toLowerCase().includes(s) ||
      a.notes?.toLowerCase().includes(s)
    );
  }, [appointments, filters.search]);

  const getAppointmentsForSlot = (day: Date, hour: number) => {
    return (filteredAppointments as any[]).filter(a => {
      const start = parseISO(a.starts_at);
      return isSameDay(start, day) && start.getHours() === hour;
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (!over || active.id === over.id) return;

    const appointment = (appointments as any[])?.find(a => a.id === active.id);
    if (!appointment) return;

    // over.id format: slot-YYYY-MM-DD-HH
    const overId = over.id as string;
    if (!overId.startsWith("slot-")) return;

    const parts = overId.split("-");
    const dateStr = parts.slice(1, 4).join("-");
    const hourStr = parts[4] || "0";
    
    const newDate = parseISO(dateStr);
    const newStartsAt = set(newDate, { 
      hours: parseInt(hourStr), 
      minutes: 0, 
      seconds: 0, 
      milliseconds: 0 
    });

    if (newStartsAt.toISOString() === appointment.starts_at) return;

    setPendingReschedule({
      appointmentId: appointment.id,
      newStartsAt: newStartsAt.toISOString(),
      oldStartsAt: appointment.starts_at,
    });
  };

  const confirmReschedule = async () => {
    if (!pendingReschedule) return;
    
    try {
      await rescheduleFn({
        data: {
          appointmentId: pendingReschedule.appointmentId,
          startsAt: pendingReschedule.newStartsAt,
        }
      });
      toast.success("Reunião reagendada com sucesso");
      queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    } catch (error: any) {
      toast.error(error.message || "Erro ao reagendar");
    } finally {
      setPendingReschedule(null);
    }
  };

  const { data: todayActions, isLoading: isLoadingActions } = useQuery({
    queryKey: ["today-actions"],
    queryFn: () => listTodayActions(),
    refetchInterval: 60000, // Atualiza a cada minuto
  });

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex flex-1 flex-col gap-6">

      {/* Header & Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center rounded-lg border border-border bg-card p-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setCurrentDate(new Date())}
              className="px-3"
            >
              Hoje
            </Button>
            <div className="mx-1 h-4 w-px bg-border" />
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(d => subWeeks(d, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(d => addWeeks(d, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <h2 className="text-lg font-semibold capitalize">
            {format(weekStart, "MMMM yyyy", { locale: ptBR })}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-card p-1">
            <Button 
              variant={view === "day" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setView("day")}
            >
              Dia
            </Button>
            <Button 
              variant={view === "week" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setView("week")}
            >
              Semana
            </Button>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-card p-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <div className="space-y-2 lg:col-span-1">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Responsável</Label>
          <Select value={filters.ownerId} onValueChange={(v) => setFilters(f => ({ ...f, ownerId: v }))}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {workspace?.members?.map(m => (
                <SelectItem key={m.id} value={m.id}>{m.full_name || m.email}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</Label>
          <Select value={filters.status} onValueChange={(v) => setFilters(f => ({ ...f, status: v }))}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {Object.entries(STATUS_MAP).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tipo</Label>
          <Select value={filters.type} onValueChange={(v) => setFilters(f => ({ ...f, type: v }))}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {Object.entries(TYPE_MAP).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Funil</Label>
          <Select value={filters.pipelineId} onValueChange={(v) => setFilters(f => ({ ...f, pipelineId: v }))}>
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              {workspace?.stages?.map(s => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3 md:mt-6 lg:col-span-1">
          <Switch 
            id="mine" 
            checked={filters.onlyMine} 
            onCheckedChange={(v) => setFilters(f => ({ ...f, onlyMine: v }))} 
          />
          <Label htmlFor="mine" className="text-sm font-medium cursor-pointer">Minhas reuniões</Label>
        </div>

        <div className="space-y-2 xl:col-span-1">
          <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Busca</Label>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Lead ou empresa..." 
              className="h-9 pl-9 bg-background"
              value={filters.search}
              onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
            />
          </div>
        </div>
      </div>

      {/* Agenda Grid */}
      <DndContext 
        sensors={sensors}
        onDragStart={(e) => setActiveDragId(e.active.id as string)}
        onDragEnd={handleDragEnd}
      >
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <div className="min-w-[800px]">
              {/* Header Days */}
              <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-border bg-muted/30">
                <div className="p-3" />
                {weekDays.map((day) => {
                  const isToday = isSameDay(day, new Date());
                  return (
                    <div key={day.toString()} className={cn("p-3 text-center border-l border-border", isToday && "bg-primary/5")}>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        {format(day, "EEE", { locale: ptBR })}
                      </p>
                      <p className={cn(
                        "mt-1 text-lg font-semibold",
                        isToday && "text-primary"
                      )}>
                        {format(day, "dd")}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Time Slots */}
              <div className="divide-y divide-border">
                {hours.map((hour) => (
                  <div key={hour} className="grid grid-cols-[80px_repeat(7,1fr)] min-h-[100px]">
                    <div className="p-2 text-right">
                      <span className="text-xs font-medium text-muted-foreground">
                        {hour}:00
                      </span>
                    </div>
                    {weekDays.map((day) => {
                      const slotAppointments = getAppointmentsForSlot(day, hour);
                      const slotId = `slot-${format(day, "yyyy-MM-dd")}-${hour}`;
                      return (
                        <TimeSlot 
                          key={slotId} 
                          id={slotId} 
                          appointments={slotAppointments}
                          onMeetingClick={setSelectedMeetingId}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <DragOverlay>
          {activeDragId ? (
            <div className="w-[180px] opacity-80 rotate-3 pointer-events-none">
              <AgendaMeetingCard 
                appointment={(appointments as any[])?.find(a => a.id === activeDragId)} 
                onClick={() => {}}
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <Dialog open={!!pendingReschedule} onOpenChange={(open) => !open && setPendingReschedule(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar reagendamento?</DialogTitle>
            <DialogDescription>
              A reunião será movida para um novo horário.
            </DialogDescription>
          </DialogHeader>
          
          {pendingReschedule && (
            <div className="flex items-center justify-center gap-6 py-8">
              <div className="text-center">
                <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Anterior</p>
                <p className="text-sm font-semibold">{format(parseISO(pendingReschedule.oldStartsAt), "dd/MM 'às' HH:mm", { locale: ptBR })}</p>
              </div>
              <ArrowRight className="h-5 w-5 text-primary" />
              <div className="text-center">
                <p className="text-[10px] font-bold uppercase text-primary mb-1">Novo</p>
                <p className="text-sm font-semibold text-primary">{format(parseISO(pendingReschedule.newStartsAt), "dd/MM 'às' HH:mm", { locale: ptBR })}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingReschedule(null)}>Cancelar</Button>
            <Button onClick={confirmReschedule}>Confirmar reagendamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MeetingDrawer 
        appointmentId={selectedMeetingId} 
        onClose={() => setSelectedMeetingId(null)}
        onOpenLead={(id) => setLeadDrawerId(id)}
      />

      {leadDrawerId && (
        <LeadDrawer 
          id={leadDrawerId} 
          onClose={() => setLeadDrawerId(null)} 
        />
      )}
    </div>
  );
}

import { useDroppable, useDraggable } from "@dnd-kit/core";

function TimeSlot({ id, appointments, onMeetingClick }: { id: string; appointments: any[]; onMeetingClick: (id: string) => void }) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div 
      ref={setNodeRef}
      className={cn(
        "border-l border-border p-1 relative min-h-[100px] transition-colors",
        isOver && "bg-primary/5 ring-2 ring-primary ring-inset"
      )}
    >
      {appointments.map((apt) => (
        <DraggableMeetingCard 
          key={apt.id} 
          appointment={apt} 
          onClick={() => onMeetingClick(apt.id)}
        />
      ))}
    </div>
  );
}

function DraggableMeetingCard({ appointment, onClick }: { appointment: any; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: appointment.id,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  if (isDragging) {
    return <div ref={setNodeRef} className="opacity-0 mb-1 h-24" style={style} />;
  }

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      <AgendaMeetingCard appointment={appointment} onClick={onClick} />
    </div>
  );
}

function MeetingDrawer({ 
  appointmentId, 
  onClose,
  onOpenLead
}: { 
  appointmentId: string | null; 
  onClose: () => void;
  onOpenLead: (id: string) => void;
}) {
  const queryClient = useQueryClient();
  const setStatus = useServerFn(setAppointmentStatus);
  
  const { data: appointments } = useQuery({
    queryKey: ["agenda-appointments"],
    enabled: !!appointmentId,
  });

  const appointment = useMemo(() => {
    const list = Array.isArray(appointments) ? appointments : [];
    return list.find((a: any) => a.id === appointmentId);
  }, [appointments, appointmentId]);

  const rescheduleMutation = useMutation({
    mutationFn: (params: { startsAt: string; durationMinutes?: number; ownerId?: string }) =>
      rescheduleMeeting({ 
        data: { 
          appointmentId: appointmentId!, 
          startsAt: params.startsAt,
          durationMinutes: params.durationMinutes,
          ownerId: params.ownerId
        } 
      }),
    onSuccess: () => {
      toast.success("Reunião reagendada com sucesso");
      queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: (status: "confirmed" | "completed" | "no_show" | "cancelled" | "scheduled") =>
      setStatus({ data: { appointmentId: appointmentId!, status } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!appointment) return null;

  const lead = appointment.leads;
  const statusInfo = STATUS_MAP[appointment.status] || { label: appointment.status, color: "bg-slate-100" };
  const start = parseISO(appointment.starts_at);
  const end = parseISO(appointment.ends_at);
  const duration = Math.round((end.getTime() - start.getTime()) / 60000);

  return (
    <Sheet open={!!appointmentId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-[500px] overflow-y-auto">
        <SheetHeader className="border-b border-border pb-6">
          <div className="flex items-center justify-between">
            <Badge className={cn("px-2 py-0.5 text-[10px] font-bold uppercase", statusInfo.color)}>
              {statusInfo.label}
            </Badge>
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {duration} min
            </span>
          </div>
          <SheetTitle className="text-xl mt-4">{lead?.name}</SheetTitle>
          <SheetDescription className="flex items-center gap-2 mt-1">
            <Building2 className="h-4 w-4" />
            {lead?.company || "Sem empresa"}
          </SheetDescription>
        </SheetHeader>

        <div className="py-6 space-y-8">
          {/* Ações da Reunião */}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">Ações da Reunião</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button 
                variant="outline" 
                className="justify-start gap-2 h-9 text-xs"
                onClick={() => statusMutation.mutate("confirmed")}
                disabled={statusMutation.isPending || appointment.status === 'confirmed'}
              >
                <CalendarCheck2 className="h-4 w-4 text-emerald-500" />
                Confirmar
              </Button>
              <WhatsappButton leadId={lead?.id} className="w-full justify-start" />
              <ReschedulePopover 
                appointment={appointment}
                onReschedule={(data) => rescheduleMutation.mutate(data)}
                isPending={rescheduleMutation.isPending}
              />
              <Button 
                variant="outline" 
                className="justify-start gap-2 h-9 text-xs"
                onClick={() => statusMutation.mutate("completed")}
                disabled={statusMutation.isPending || appointment.status === 'completed'}
              >
                <CheckCircle2 className="h-4 w-4 text-primary" />
                Realizada
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2 h-9 text-xs"
                onClick={() => statusMutation.mutate("no_show")}
                disabled={statusMutation.isPending || appointment.status === 'no_show'}
              >
                <AlertCircle className="h-4 w-4 text-amber-500" />
                No-show
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2 h-9 text-xs"
                onClick={() => statusMutation.mutate("cancelled")}
                disabled={statusMutation.isPending || appointment.status === 'cancelled'}
              >
                <XCircle className="h-4 w-4 text-rose-500" />
                Cancelar
              </Button>
              <Button 
                variant="outline" 
                className="justify-start gap-2 h-9 text-xs"
                onClick={() => onOpenLead(lead?.id)}
              >
                <UserPlus className="h-4 w-4" />
                Abrir Lead
              </Button>
            </div>
          </section>

          {/* Informações da Reunião */}
          <section className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Informações da Reunião</h3>
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-border bg-muted/30 p-4">
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Data</Label>
                <p className="text-sm font-medium">{format(start, "dd/MM/yyyy")}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Horário</Label>
                <p className="text-sm font-medium">{format(start, "HH:mm")} - {format(end, "HH:mm")}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Tipo</Label>
                <p className="text-sm font-medium">{TYPE_MAP[appointment.type] || "Reunião comercial"}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Responsável</Label>
                <p className="text-sm font-medium">{appointment.owner_name || "Não atribuído"}</p>
              </div>
              {appointment.meeting_url && (
                <div className="col-span-2 pt-2 border-t border-border/50">
                  <Label className="text-[10px] text-muted-foreground uppercase">Link da Reunião</Label>
                  <a 
                    href={appointment.meeting_url} 
                    target="_blank" 
                    rel="noreferrer"
                    className="flex items-center gap-2 text-sm font-medium text-primary hover:underline mt-1"
                  >
                    <Video className="h-4 w-4" />
                    Entrar na reunião
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* Informações do Lead */}
          <section className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Informações do Lead</h3>
            <div className="grid grid-cols-2 gap-y-4">
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">WhatsApp</Label>
                <p className="text-sm font-medium">{lead?.whatsapp || "-"}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Instagram</Label>
                <p className="text-sm font-medium">{lead?.instagram || "-"}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Origem</Label>
                <p className="text-sm font-medium">{lead?.source || "-"}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground uppercase">Valor do Lead</Label>
                <p className="text-sm font-medium">
                  {lead?.deal_value ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(lead.deal_value) : "-"}
                </p>
              </div>
            </div>
          </section>

          {/* Observações */}
          {appointment.notes && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Observações</h3>
              <div className="rounded-lg border border-border p-3 bg-background text-sm italic text-muted-foreground">
                "{appointment.notes}"
              </div>
            </section>
          )}

          {/* Próxima Ação */}
          {lead?.next_action && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Próxima Ação</h3>
              <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
                <div className="mt-0.5">
                  <CheckCircle2 className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">{lead.next_action}</p>
                  {lead.next_action_at && (
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Prazo: {formatDateTime(lead.next_action_at)}
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        <SheetFooter className="border-t border-border pt-6 mt-6">
          <Button variant="ghost" className="w-full" onClick={onClose}>Fechar</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function AgendaMeetingCard({ 
  appointment,
  onClick
}: { 
  appointment: any;
  onClick: () => void;
}) {
  const status = STATUS_MAP[appointment.status] || { label: appointment.status, color: "bg-slate-100" };
  const start = parseISO(appointment.starts_at);

  return (
    <div 
      onClick={onClick}
      className={cn(
      "group relative flex flex-col gap-1.5 rounded-lg border bg-background p-2 shadow-sm transition-all hover:shadow-md cursor-pointer",
      "mb-1 border-border border-l-4 border-l-primary/40",
      appointment.status === 'cancelled' && "opacity-50 grayscale"
    )}>
      <div className="flex items-start justify-between">
        <span className="text-[10px] font-bold text-muted-foreground">
          {format(start, "HH:mm")}
        </span>
        <Badge variant="outline" className={cn("h-4 px-1 text-[9px] font-bold uppercase", status.color)}>
          {status.label}
        </Badge>
      </div>

      <div className="min-w-0">
        <p className="truncate text-xs font-bold leading-tight group-hover:text-primary">
          {appointment.leads?.name}
        </p>
        {appointment.leads?.company && (
          <p className="truncate text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
            <Building2 className="h-3 w-3" />
            {appointment.leads.company}
          </p>
        )}
      </div>

      <div className="mt-1 flex flex-wrap gap-1">
        <div className="flex items-center gap-1 rounded bg-muted/50 px-1 py-0.5 text-[9px] text-muted-foreground">
          <Tag className="h-2.5 w-2.5" />
          {appointment.source || "Direto"}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-border/50 pt-2">
        <div className="flex -space-x-1.5 overflow-hidden">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[9px] font-bold border border-background" title={appointment.owner_name}>
            {appointment.owner_name?.slice(0, 1).toUpperCase() || "U"}
          </div>
        </div>
        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button variant="ghost" size="icon" className="h-6 w-6">
            <Video className="h-3.5 w-3.5 text-primary" />
          </Button>
          <Button variant="ghost" size="icon" className="h-6 w-6">
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

function ReschedulePopover({ 
  appointment, 
  onReschedule,
  isPending 
}: { 
  appointment: any; 
  onReschedule: (data: { startsAt: string; durationMinutes?: number; ownerId?: string }) => void;
  isPending: boolean;
}) {
  const [date, setDate] = useState<Date | undefined>(new Date(appointment.starts_at));
  const [duration, setDuration] = useState<string>(
    Math.round((parseISO(appointment.ends_at).getTime() - parseISO(appointment.starts_at).getTime()) / 60000).toString()
  );
  const [ownerId, setOwnerId] = useState<string>(appointment.owner_id || "all");
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  const { data: workspace } = useQuery(workspaceQuery);
  const getSlots = useServerFn(getAvailableSlots);

  const { data: slotsData, isLoading: isLoadingSlots } = useQuery({
    queryKey: ["available-slots", appointment.calendar_id, date, appointment.id],
    queryFn: async () => {
      if (!date) return { status: "unavailable", slots: [] };
      return getSlots({
        data: {
          calendarId: appointment.calendar_id,
          date: format(date, "yyyy-MM-dd"),
          excludeAppointmentId: appointment.id
        }
      });
    },
    enabled: !!date && !!appointment.calendar_id
  });

  const handleConfirm = () => {
    if (!date || !selectedSlot) return;

    const [hours, minutes] = selectedSlot.split(":").map(Number);
    const newStartsAt = set(date, { 
      hours: hours || 0, 
      minutes: minutes || 0, 
      seconds: 0, 
      milliseconds: 0 
    });

    onReschedule({
      startsAt: newStartsAt.toISOString(),
      durationMinutes: parseInt(duration),
      ownerId: ownerId === "all" ? undefined : (ownerId as string)
    } as any);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          className="justify-start gap-2 h-9 text-xs"
          disabled={isPending}
        >
          <CalendarIcon className="h-4 w-4 text-amber-500" />
          Reagendar
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="start">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase">Data</Label>
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              className="rounded-md border border-border"
              locale={ptBR}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase">Duração</Label>
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 min</SelectItem>
                  <SelectItem value="30">30 min</SelectItem>
                  <SelectItem value="45">45 min</SelectItem>
                  <SelectItem value="60">60 min</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase">Responsável</Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Manter atual</SelectItem>
                  {workspace?.members?.map((m: any) => (
                    <SelectItem key={m.id} value={m.id}>{m.full_name || m.email}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase">Horários Disponíveis</Label>
            <div className="grid grid-cols-3 gap-1 max-h-32 overflow-y-auto pr-1">
              {isLoadingSlots ? (
                <div className="col-span-3 text-[10px] text-center py-4 text-muted-foreground italic">Carregando...</div>
              ) : (slotsData?.slots || []).length === 0 ? (
                <div className="col-span-3 text-[10px] text-center py-4 text-muted-foreground italic">Nenhum horário</div>
              ) : (
                (slotsData?.slots || []).map((slotInfo: any) => (
                  <Button
                    key={slotInfo.time}
                    variant={selectedSlot === slotInfo.time ? "default" : "outline"}
                    size="sm"
                    className="h-7 text-[10px] px-0"
                    onClick={() => setSelectedSlot(slotInfo.time)}
                  >
                    {slotInfo.time}
                  </Button>
                ))
              )}
            </div>
          </div>

          <Button 
            className="w-full h-9 text-xs" 
            disabled={!selectedSlot || isPending}
            onClick={handleConfirm}
          >
            Confirmar Reagendamento
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
