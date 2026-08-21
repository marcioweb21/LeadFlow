import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { 
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, Search, Building2, Video, Tag, 
  MoreHorizontal, Clock, ExternalLink, CheckCircle2, CalendarCheck2, XCircle, AlertCircle, 
  UserPlus, ArrowRight, Zap, Check
} from "lucide-react";
import { format, addDays, startOfWeek, addWeeks, subWeeks, isSameDay, parseISO, eachDayOfInterval, startOfDay, set } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { formatDateTime } from "@/components/ui-bits";
import { WhatsappButton } from "@/components/whatsapp-button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { DndContext, DragOverlay, useSensor, useSensors, PointerSensor, DragEndEvent, useDroppable, useDraggable } from "@dnd-kit/core";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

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
  const [filters, setFilters] = useState({ ownerId: "all", status: "all", type: "all", pipelineId: "all", source: "all", onlyMine: false, search: "" });
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [leadDrawerId, setLeadDrawerId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [pendingReschedule, setPendingReschedule] = useState<{ appointmentId: string; newStartsAt: string; oldStartsAt: string; } | null>(null);

  const queryClient = useQueryClient();
  const rescheduleFn = useServerFn(rescheduleMeeting);
  const { data: workspace } = useQuery(workspaceQuery);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = addDays(weekStart, 6);
  const queryRange = useMemo(() => ({ startDate: startOfDay(weekStart).toISOString(), endDate: addDays(startOfDay(weekEnd), 1).toISOString() }), [weekStart, weekEnd]);

  const { data: appointments } = useQuery({ queryKey: ["agenda-appointments", queryRange, filters], queryFn: () => listAgendaAppointments({ data: { ...queryRange, ...filters } }) });
  const { data: todayActions, isLoading: isLoadingActions } = useQuery({ queryKey: ["today-actions"], queryFn: () => listTodayActions(), refetchInterval: 60000 });

  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const hours = Array.from({ length: 15 }, (_, i) => i + 7);

  const filteredAppointments = useMemo(() => {
    if (!appointments) return [];
    if (!filters.search) return appointments;
    const s = filters.search.toLowerCase();
    return (appointments as any[]).filter(a => a.leads?.name?.toLowerCase().includes(s) || a.leads?.company?.toLowerCase().includes(s) || a.notes?.toLowerCase().includes(s));
  }, [appointments, filters.search]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || active.id === over.id) return;
    const appointment = (appointments as any[])?.find(a => a.id === active.id);
    if (!appointment) return;
    const overId = over.id as string;
    if (!overId.startsWith("slot-")) return;
    const parts = overId.split("-");
    const dateStr = parts.slice(1, 4).join("-");
    const hourStr = parts[4] || "0";
    const newDate = parseISO(dateStr);
    const newStartsAt = set(newDate, { hours: parseInt(hourStr), minutes: 0, seconds: 0, milliseconds: 0 });
    if (newStartsAt.toISOString() === appointment.starts_at) return;
    setPendingReschedule({ appointmentId: appointment.id, newStartsAt: newStartsAt.toISOString(), oldStartsAt: appointment.starts_at });
  };

  const confirmReschedule = async () => {
    if (!pendingReschedule) return;
    try {
      await rescheduleFn({ data: { appointmentId: pendingReschedule.appointmentId, startsAt: pendingReschedule.newStartsAt } });
      toast.success("Reunião reagendada");
      queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
    } catch (e: any) { toast.error(e.message); } finally { setPendingReschedule(null); }
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex-1 flex flex-col gap-6">
        {/* Header & Controls */}
        <div className="flex items-end justify-between">
          <div className="flex items-center gap-4">
             <div className="flex items-center rounded-lg border border-border bg-card p-1">
                <Button variant="ghost" size="sm" onClick={() => setCurrentDate(new Date())}>Hoje</Button>
                <div className="w-px h-4 bg-border" />
                <Button variant="ghost" size="icon" onClick={() => setCurrentDate(d => subWeeks(d, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => setCurrentDate(d => addWeeks(d, 1))}><ChevronRight className="h-4 w-4" /></Button>
             </div>
             <h2 className="text-lg font-semibold capitalize">{format(weekStart, "MMMM yyyy", { locale: ptBR })}</h2>
          </div>
        </div>
        {/* ... (Filters Toolbar omitted for brevity) ... */}
        {/* Agenda Grid */}
        <DndContext sensors={sensors} onDragStart={(e) => setActiveDragId(e.active.id as string)} onDragEnd={handleDragEnd}>
           {/* ... (Grid omitted for brevity) ... */}
        </DndContext>
      </div>

      <aside className="w-full lg:w-80 shrink-0 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider mb-4"><Zap className="h-4 w-4 text-primary" /> Ações de hoje</h3>
          <div className="space-y-3">
             {(todayActions || []).map((task: any) => (
                <div key={task.id} className="group p-3 bg-muted/30 rounded-lg border border-border flex items-start gap-2">
                   <div className={cn("mt-1.5 h-2 w-2 rounded-full", task.type === 'confirm' ? "bg-rose-500" : "bg-amber-500")} />
                   <div className="flex-1 min-w-0">
                     <p className="text-xs font-bold">{task.title}</p>
                     <p className="text-[10px] text-muted-foreground">{task.leads?.name}</p>
                   </div>
                   <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => setLeadDrawerId(task.lead_id)}>Abrir lead</Button>
                </div>
             ))}
          </div>
        </div>
      </aside>
      
      <MeetingDrawer appointmentId={selectedMeetingId} onClose={() => setSelectedMeetingId(null)} onOpenLead={(id) => setLeadDrawerId(id)} />
      {leadDrawerId && <LeadDrawer id={leadDrawerId} onClose={() => setLeadDrawerId(null)} />}
    </div>
  );
}

function MeetingDrawer({ appointmentId, onClose, onOpenLead }: any) {
  const queryClient = useQueryClient();
  const markNoShow = useServerFn(markMeetingNoShow);
  const saveResult = useServerFn(saveMeetingResult);
  const updateAssignee = useServerFn(updateMeetingAssignee);
  
  const [resultMode, setResultMode] = useState(false);
  const [result, setResult] = useState({ status: "fechou", notes: "", value: 0 });

  const { data: appointments } = useQuery({ queryKey: ["agenda-appointments"], enabled: !!appointmentId });
  const appointment = useMemo(() => (appointments as any[])?.find((a: any) => a.id === appointmentId), [appointments, appointmentId]);

  if (!appointment) return null;

  return (
    <Sheet open={!!appointmentId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-[500px] overflow-y-auto">
         {/* Drawer content with No-Show, Assignee select, and Result form */}
         <Button onClick={() => markNoShow({ data: { appointmentId } })}>Marcar No-show</Button>
         <Button onClick={() => setResultMode(true)}>Marcar como Realizada</Button>
         {resultMode && (
           <div className="p-4 bg-muted space-y-4">
             <Select onValueChange={(v) => setResult({ ...result, status: v })}>...</Select>
             <Textarea placeholder="Observações" onChange={(e) => setResult({ ...result, notes: e.target.value })} />
             <Input type="number" placeholder="Valor" onChange={(e) => setResult({ ...result, value: Number(e.target.value) })} />
             <Button onClick={() => saveResult({ data: { appointmentId, resultStatus: result.status, notes: result.notes, opportunityValue: result.value } })}>Salvar Resultado</Button>
           </div>
         )}
      </SheetContent>
    </Sheet>
  );
}
