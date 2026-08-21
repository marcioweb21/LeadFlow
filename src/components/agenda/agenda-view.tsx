import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { 
  ChevronLeft, ChevronRight, Search, Building2, Video, Tag, 
  MoreHorizontal, Clock, AlertCircle, UserPlus, Zap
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
  updateMeetingAssignee
} from "@/lib/agenda.functions";
import { rescheduleMeeting, setAppointmentStatus } from "@/lib/scheduling.functions";
import { workspaceQuery } from "@/components/app-shell";
import { LeadDrawer } from "@/components/lead-drawer";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled: { label: "Agendada", color: "bg-blue-100 text-blue-700 border-blue-200" },
  confirmed: { label: "Confirmada", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  completed: { label: "Realizada", color: "bg-slate-100 text-slate-700 border-slate-200" },
  no_show: { label: "No-show", color: "bg-rose-100 text-rose-700 border-rose-200" },
};

export function AgendaView() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [leadDrawerId, setLeadDrawerId] = useState<string | null>(null);
  const [filters, setFilters] = useState({ ownerId: "all", search: "" });

  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 });
  const weekEnd = addDays(weekStart, 6);
  const queryRange = useMemo(() => ({ startDate: startOfDay(weekStart).toISOString(), endDate: addDays(startOfDay(weekEnd), 1).toISOString() }), [weekStart, weekEnd]);

  const { data: appointments } = useQuery({ queryKey: ["agenda-appointments", queryRange, filters], queryFn: () => listAgendaAppointments({ data: { ...queryRange, ...filters } }) });
  const { data: todayActions, isLoading: isLoadingActions } = useQuery({ queryKey: ["today-actions"], queryFn: () => listTodayActions(), refetchInterval: 60000 });

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      <div className="flex-1 space-y-6">
        <div className="flex items-center justify-between">
           <h2 className="text-xl font-bold">{format(weekStart, "MMMM yyyy", { locale: ptBR })}</h2>
           <div className="flex gap-2">
             <Button variant="ghost" onClick={() => setCurrentDate(d => subWeeks(d, 1))}><ChevronLeft /></Button>
             <Button variant="ghost" onClick={() => setCurrentDate(d => addWeeks(d, 1))}><ChevronRight /></Button>
           </div>
        </div>
        <div className="grid grid-cols-7 gap-px border bg-border rounded-lg overflow-hidden">
           {eachDayOfInterval({ start: weekStart, end: weekEnd }).map((day) => (
              <div key={day.toString()} className="bg-card p-4 text-center">
                 <p className="text-xs uppercase font-bold">{format(day, "EEE", { locale: ptBR })}</p>
                 <p className="text-lg font-bold">{format(day, "dd")}</p>
              </div>
           ))}
        </div>
      </div>

      <aside className="w-full lg:w-80 shrink-0 space-y-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="flex items-center gap-2 text-sm font-bold mb-4"><Zap className="h-4 w-4 text-primary" /> Ações de hoje</h3>
          <div className="space-y-3">
             {(todayActions || []).map((task: any) => (
                <div key={task.id} className="p-3 bg-muted/30 rounded-lg border flex items-start gap-2">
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
      </aside>
      
      <MeetingDrawer appointmentId={selectedMeetingId} onClose={() => setSelectedMeetingId(null)} onOpenLead={(id: string) => setLeadDrawerId(id)} />
      {leadDrawerId && <LeadDrawer id={leadDrawerId} onClose={() => setLeadDrawerId(null)} />}
    </div>
  );
}

function MeetingDrawer({ appointmentId, onClose, onOpenLead }: { appointmentId: string | null; onClose: () => void; onOpenLead: (id: string) => void }) {
  const queryClient = useQueryClient();
  const markNoShow = useServerFn(markMeetingNoShow);
  const saveResult = useServerFn(saveMeetingResult);
  const [resultMode, setResultMode] = useState(false);
  const [result, setResult] = useState({ status: "completed", notes: "", value: 0 });

  const { data: appointments } = useQuery({ queryKey: ["agenda-appointments"], enabled: !!appointmentId });
  const appointment = useMemo(() => (appointments as any[])?.find((a: any) => a.id === appointmentId), [appointments, appointmentId]);

  if (!appointment) return null;

  return (
    <Sheet open={!!appointmentId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="sm:max-w-[500px]">
         <div className="py-6 space-y-4">
            <h3 className="font-bold">Ações da Reunião</h3>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => markNoShow({ data: { appointmentId } }).then(() => queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] }))}>
                <AlertCircle className="mr-2 h-4 w-4 text-rose-500" /> No-show
              </Button>
              <Button variant="outline" onClick={() => setResultMode(true)}>
                <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Realizada
              </Button>
            </div>
            {resultMode && (
              <div className="p-4 bg-muted rounded-lg space-y-3">
                 <Select onValueChange={(v) => setResult({ ...result, status: v })}>
                   <SelectTrigger><SelectValue placeholder="Status final" /></SelectTrigger>
                   <SelectContent>
                     <SelectItem value="completed">Concluída</SelectItem>
                     <SelectItem value="won">Venda Realizada</SelectItem>
                   </SelectContent>
                 </Select>
                 <Textarea placeholder="Notas..." onChange={(e) => setResult({ ...result, notes: e.target.value })} />
                 <Input type="number" placeholder="Valor oportunidade" onChange={(e) => setResult({ ...result, value: Number(e.target.value) })} />
                 <Button className="w-full" onClick={() => saveResult({ data: { appointmentId, resultStatus: result.status, notes: result.notes, opportunityValue: result.value } }).then(() => { setResultMode(false); queryClient.invalidateQueries({ queryKey: ["agenda-appointments"] }); })}>Salvar</Button>
              </div>
            )}
         </div>
      </SheetContent>
    </Sheet>
  );
}
