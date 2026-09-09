import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronLeft, ChevronRight, Search, Building2, Video, Tag,
  MoreHorizontal, Clock, AlertCircle, UserRoundPlus, ListChecks, CheckCircle2,
  CalendarCheck2, XCircle, User, Filter, ArrowRight, Ban, RotateCcw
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
  listTodayActions,
  markMeetingNoShow,
  saveMeetingResult,
  updateMeetingAssignee,
  getAgendaStats,
  getUpcomingMeetingsSummary
} from "@/lib/agenda.functions";
import { rescheduleMeeting, setAppointmentStatus } from "@/lib/scheduling.functions";
import { workspaceQuery } from "@/components/app-shell";
import { LeadDrawer } from "@/components/lead-drawer";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";
import { WhatsappButton } from "@/components/whatsapp-button";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled: { label: "Agendada", color: "bg-blue-100 text-blue-700 border-blue-200" },
  confirmed: { label: "Confirmada", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  completed: { label: "Realizada", color: "bg-slate-100 text-slate-700 border-slate-200" },
  no_show: { label: "No-show", color: "bg-rose-100 text-rose-700 border-rose-200" },
  cancelled: { label: "Cancelada", color: "bg-zinc-100 text-zinc-500 border-zinc-300 line-through" },
};

export function AgendaView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [leadDrawerId, setLeadDrawerId] = useState<string | null>(null);
  const [filters, setFilters] = useState({ ownerId: "all", search: "" });
  const [showCancelled, setShowCancelled] = useState(false);

  const queryClient = useQueryClient();
  const { data: workspace } = useQuery(workspaceQuery);

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = addDays(weekStart, 6);
  const queryRange = useMemo(() => ({ startDate: startOfDay(weekStart).toISOString(), endDate: addDays(startOfDay(weekEnd), 1).toISOString() }), [weekStart, weekEnd]);

  const { data: appointments } = useQuery({ 
    queryKey: ["agenda-appointments", queryRange, filters], 
    queryFn: () => listAgendaAppointments({ data: { ...queryRange, ...filters } }) 
  });
  const { data: todayActions, isLoading: isLoadingActions } = useQuery({ 
    queryKey: ["today-actions"], 
    queryFn: () => listTodayActions(), 
    refetchInterval: 60000 
  });

  const { data: stats } = useQuery({
    queryKey: ["agenda-stats"],
    queryFn: () => getAgendaStats(),
    refetchInterval: 30000
  });

  const { data: upcomingSummary } = useQuery({
    queryKey: ["upcoming-meetings-summary"],
    queryFn: () => getUpcomingMeetingsSummary(),
    refetchInterval: 60000
  });

  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const hours = Array.from({ length: 15 }, (_, i) => i + 7);

  const getAppointmentsForSlot = (day: Date, hour: number) => {
    return (appointments as any[] || []).filter(a => {
      if (!showCancelled && a.status === "cancelled") return false;
      const start = parseISO(a.starts_at);
      return isSameDay(start, day) && start.getHours() === hour;
    });
  };

  const cancelledCount = (appointments as any[] || []).filter(a => a.status === "cancelled").length;

  return (
    <div className="flex flex-col gap-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Hoje</p>
          <p className="text-2xl font-bold">{stats?.total || 0}</p>
          <p className="text-[10px] text-muted-foreground">Reuniões no total</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-emerald-500 mb-1">Confirmadas</p>
          <p className="text-2xl font-bold">{stats?.confirmed || 0}</p>
          <p className="text-[10px] text-muted-foreground">Prontas para acontecer</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-amber-500 mb-1">Pendentes</p>
          <p className="text-2xl font-bold">{stats?.pending || 0}</p>
          <p className="text-[10px] text-muted-foreground">Aguardando confirmação</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase text-rose-500 mb-1">No-shows</p>
          <p className="text-2xl font-bold">{stats?.noShow || 0}</p>
          <p className="text-[10px] text-muted-foreground">Faltas registradas</p>
        </div>
        <button
          onClick={() => setShowCancelled(v => !v)}
          className={cn(
            "bg-card border rounded-xl p-4 shadow-sm text-left transition-colors",
            showCancelled ? "border-primary/40 bg-primary/5" : "border-border"
          )}
        >
          <div className="flex items-center gap-2">
            {showCancelled ? <Ban className="h-3.5 w-3.5 text-primary" /> : <CheckCircle2 className="h-3.5 w-3.5 text-muted-foreground" />}
            <p className="text-[10px] font-bold uppercase text-muted-foreground">{showCancelled ? "Ocultar canceladas" : "Mostrar canceladas"}</p>
          </div>
          <p className="mt-2 text-2xl font-bold">{cancelledCount}</p>
          <p className="text-[10px] text-muted-foreground">{showCancelled ? "Exibindo na agenda" : "Ocultas na agenda"}</p>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        <div className="flex-1 space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center rounded-lg border border-border bg-card p-1">
                <Button variant="ghost" size="sm" onClick={() => setCurrentDate(new Date())}>Hoje</Button>
                <div className="w-px h-4 bg-border mx-1" />
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentDate(d => subWeeks(d, 1))}><ChevronLeft className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentDate(d => addWeeks(d, 1))}><ChevronRight className="h-4 w-4" /></Button>
              </div>
              <h2 className="text-lg font-bold capitalize">{format(weekStart, "MMMM yyyy", { locale: ptBR })}</h2>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="grid grid-cols-[80px_repeat(7,1fr)] border-b border-border bg-muted/30">
              <div className="p-3" />
              {weekDays.map((day) => (
                <div key={day.toString()} className={cn("p-3 text-center border-l border-border", isSameDay(day, new Date()) && "bg-primary/5")}>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{format(day, "EEE", { locale: ptBR })}</p>
                  <p className={cn("mt-1 text-lg font-semibold", isSameDay(day, new Date()) && "text-primary")}>{format(day, "dd")}</p>
                </div>
              ))}
            </div>
            <div className="divide-y divide-border h-[600px] overflow-y-auto">
              {hours.map((hour) => (
                <div key={hour} className="grid grid-cols-[80px_repeat(7,1fr)] min-h-[100px]">
                  <div className="p-2 text-right">
                    <span className="text-xs font-medium text-muted-foreground">{hour}:00</span>
                  </div>
                  {weekDays.map((day) => {
                    const slotApts = getAppointmentsForSlot(day, hour);
                    return (
                      <div key={day.toString()} className="border-l border-border p-1">
                        {slotApts.map((apt: any) => (
                          <div
                            key={apt.id}
                            onClick={() => setSelectedMeetingId(apt.id)}
                            className={cn(
                              "p-2 mb-1 border rounded shadow-sm cursor-pointer hover:border-primary transition-all",
                              apt.status === "cancelled"
                                ? "bg-zinc-50 border-zinc-300 opacity-60"
                                : "bg-background border-border"
                            )}
                          >
                            <p className="text-[10px] font-bold">{format(parseISO(apt.starts_at), "HH:mm")}</p>
                            <p className={cn("text-xs font-bold truncate", apt.status === "cancelled" && "line-through text-muted-foreground")}>
                              {apt.leads?.name}
                            </p>
                            {apt.status === "cancelled" && (
                              <span className="inline-block mt-0.5 text-[8px] font-bold uppercase text-zinc-500">Cancelada</span>
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="w-full lg:w-80 shrink-0 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider mb-4"><ListChecks className="h-4 w-4 text-primary" /> Ações de hoje</h3>
            <div className="space-y-3">
              {isLoadingActions ? (
                <p className="text-xs text-muted-foreground">Carregando...</p>
              ) : (todayActions || []).map((task: any) => (
                <div key={task.id} className="p-3 bg-muted/30 rounded-lg border flex items-start gap-2 group hover:border-primary/50 transition-colors">
                  <div className="mt-1.5 h-2 w-2 rounded-full bg-amber-500" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold">{task.title}</p>
                    <p className="text-[10px] text-muted-foreground">{task.leads?.name}</p>
                  </div>
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => setLeadDrawerId(task.lead_id)}>Lead</Button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider mb-4">Próximas reuniões</h3>
            <div className="space-y-4">
              {(upcomingSummary || []).map((day: any) => (
                <div key={day.date} className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold capitalize">{day.label}</p>
                    <p className="text-[10px] text-muted-foreground">{format(parseISO(day.date), "dd/MM")}</p>
                  </div>
                  <Badge variant="outline" className="font-bold">
                    {day.count} {day.count === 1 ? 'reunião' : 'reuniões'}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
      
      <MeetingDrawer appointmentId={selectedMeetingId} onClose={() => setSelectedMeetingId(null)} onOpenLead={(id: string) => setLeadDrawerId(id)} />
      {leadDrawerId && <LeadDrawer id={leadDrawerId} onClose={() => setLeadDrawerId(null)} />}
    </div>
  );
}

function MeetingDrawer({ appointmentId, onClose, onOpenLead }: { appointmentId: string | null; onClose: () => void; onOpenLead: (id: string) => void }) {
  const queryClient = useQueryClient();
  const markNoShow = useServerFn(markMeetingNoShow);
  const saveResult = useServerFn(saveMeetingResult);
  const updateAssignee = useServerFn(updateMeetingAssignee);
  const setStatus = useServerFn(setAppointmentStatus);

  const [resultMode, setResultMode] = useState(false);
  const [result, setResult] = useState({ status: "completed", notes: "", value: 0 });
  const [cancelOpen, setCancelOpen] = useState(false);

  const { data: appointments } = useQuery({ queryKey: ["agenda-appointments"], enabled: !!appointmentId });
  const { data: workspace } = useQuery(workspaceQuery);

  const appointment = useMemo(() => (appointments as any[])?.find((a: any) => a.id === appointmentId), [appointments, appointmentId]);

  if (!appointment) return null;

  const lead = appointment.leads;
  const statusInfo = STATUS_MAP[appointment.status] || { label: appointment.status, color: "bg-slate-100" };

  return (
    <Sheet open={!!appointmentId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-[500px] overflow-y-auto">
         <SheetHeader className="border-b pb-6">
            <Badge className={cn("w-fit", statusInfo.color)}>{statusInfo.label}</Badge>
            <SheetTitle className="text-xl mt-4">{lead?.name}</SheetTitle>
            <SheetDescription className="flex items-center gap-2">
              <Building2 className="h-4 w-4" /> {lead?.company || "Sem empresa"}
            </SheetDescription>
         </SheetHeader>

         <div className="py-6 space-y-8">
            <section>
               <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">Ações da Reunião</h3>
               <div className="grid grid-cols-2 gap-2">
                 {appointment.status === "cancelled" ? (
                   <Button variant="outline" className="justify-start text-xs h-9 col-span-2" onClick={() => {
                     setStatus({ data: { appointmentId, status: "scheduled" } }).then(() => {
                       toast.success("Reunião reativada");
                       queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
                       queryClient.invalidateQueries({ queryKey: ["agenda-stats"] });
                     });
                   }}>
                     <RotateCcw className="mr-2 h-4 w-4 text-primary" /> Reativar reunião
                   </Button>
                 ) : (
                   <>
                     <Button variant="outline" className="justify-start text-xs h-9" onClick={() => {
                       markNoShow({ data: { appointmentId } }).then(() => {
                         toast.success("No-show registrado");
                         queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
                         queryClient.invalidateQueries({ queryKey: ["agenda-stats"] });
                       });
                     }}>
                       <AlertCircle className="mr-2 h-4 w-4 text-rose-500" /> No-show
                     </Button>
                     <Button variant="outline" className="justify-start text-xs h-9" onClick={() => setResultMode(true)}>
                       <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Realizada
                     </Button>
                   </>
                 )}
                 <WhatsappButton leadId={lead?.id} className="w-full justify-start text-xs h-9" />
                 <Button variant="outline" className="justify-start text-xs h-9" onClick={() => onOpenLead(lead?.id)}>
                   <UserRoundPlus className="mr-2 h-4 w-4" /> Abrir Lead
                 </Button>
                 {appointment.status !== "cancelled" && (
                   <Button variant="outline" className="justify-start text-xs h-9 col-span-2 text-destructive hover:bg-destructive/10" onClick={() => setCancelOpen(true)}>
                     <Ban className="mr-2 h-4 w-4" /> Cancelar reunião
                   </Button>
                 )}
               </div>
             </section>

             {appointment.status === "cancelled" && (
               <section className="p-4 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
                 <div className="flex items-center gap-2">
                   <Ban className="h-4 w-4 text-zinc-500" />
                   <p className="text-sm font-bold text-zinc-600">Reunião Cancelada</p>
                 </div>
                 <p className="text-xs text-muted-foreground">
                   Esta reunião foi cancelada. Tarefas de lembrete associadas foram desativadas.
                   Você pode reativá-la acima ou remarcar abrindo o lead.
                 </p>
               </section>
             )}

            {resultMode && (
              <section className="p-4 bg-muted rounded-xl space-y-4 border border-primary/20">
                 <h4 className="text-sm font-bold">Resultado da Reunião</h4>
                 <div className="space-y-3">
                   <div>
                     <Label className="text-[10px] uppercase font-bold text-muted-foreground">Status Final</Label>
                     <Select onValueChange={(v) => setResult({ ...result, status: v })} defaultValue={result.status}>
                       <SelectTrigger className="h-8 text-xs">
                         <SelectValue />
                       </SelectTrigger>
                       <SelectContent>
                         <SelectItem value="completed">Venda Ganha</SelectItem>
                         <SelectItem value="lost">Venda Perdida</SelectItem>
                         <SelectItem value="follow_up">Agendar Follow-up</SelectItem>
                       </SelectContent>
                     </Select>
                   </div>
                   <div>
                     <Label className="text-[10px] uppercase font-bold text-muted-foreground">Valor Estimado</Label>
                     <Input 
                       type="number" 
                       className="h-8 text-xs"
                       placeholder="R$ 0,00" 
                       onChange={(e) => setResult({ ...result, value: Number(e.target.value) })} 
                     />
                   </div>
                   <div>
                     <Label className="text-[10px] uppercase font-bold text-muted-foreground">Notas</Label>
                     <Textarea 
                       className="text-xs min-h-[80px]"
                       placeholder="Como foi a reunião? Quais as próximas etapas?" 
                       onChange={(e) => setResult({ ...result, notes: e.target.value })} 
                     />
                   </div>
                   <div className="flex gap-2">
                     <Button variant="ghost" className="flex-1 h-8 text-xs" onClick={() => setResultMode(false)}>Cancelar</Button>
                     <Button className="flex-1 h-8 text-xs" onClick={() => {
                        saveResult({ data: { 
                          appointmentId, 
                          resultStatus: result.status, 
                          notes: result.notes, 
                          opportunityValue: result.value 
                        } }).then(() => {
                          toast.success("Resultado salvo");
                          setResultMode(false);
                          queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
                          queryClient.invalidateQueries({ queryKey: ["agenda-stats"] });
                        });
                     }}>Salvar Resultado</Button>
                   </div>
                 </div>
              </section>
            )}

            <section>
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">Trocar Responsável</h3>
              <div className="flex gap-2">
                <Select onValueChange={(v) => updateAssignee({ data: { appointmentId, newOwnerId: v, updateLeadOwner: true } }).then(() => {
                  toast.success("Responsável atualizado");
                  queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
                })}>
                  <SelectTrigger className="flex-1 h-9 text-xs">
                    <SelectValue placeholder="Selecionar SDR/Vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    {workspace?.members?.map((m: any) => (
                      <SelectItem key={m.id} value={m.id}>{m.full_name || m.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
             </section>

             {cancelOpen && (
               <section className="p-4 bg-destructive/5 rounded-xl border border-destructive/20 space-y-4">
                 <div className="flex items-center gap-2">
                   <Ban className="h-4 w-4 text-destructive" />
                   <h4 className="text-sm font-bold text-destructive">Confirmar Cancelamento</h4>
                 </div>
                 <p className="text-xs text-muted-foreground">
                   A reunião será marcada como cancelada. As tarefas de lembrete associadas serão desativadas.
                   Você poderá reativar a reunião depois se mudar de ideia.
                 </p>
                 <div className="flex gap-2">
                   <Button variant="ghost" className="flex-1 h-8 text-xs" onClick={() => setCancelOpen(false)}>Voltar</Button>
                   <Button variant="destructive" className="flex-1 h-8 text-xs" onClick={() => {
                     setStatus({ data: { appointmentId, status: "cancelled" } }).then(() => {
                       toast.success("Reunião cancelada");
                       setCancelOpen(false);
                       queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] });
                       queryClient.invalidateQueries({ queryKey: ["agenda-stats"] });
                     });
                   }}>
                     <Ban className="mr-2 h-3.5 w-3.5" /> Confirmar cancelamento
                   </Button>
                 </div>
               </section>
             )}
          </div>
       </SheetContent>
     </Sheet>
   );
}
