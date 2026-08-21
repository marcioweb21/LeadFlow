import { useState, useMemo } from "react";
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
  UserPlus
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
  addHours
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
import { listAgendaAppointments } from "@/lib/agenda.functions";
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

  const { data: workspace } = useQuery(workspaceQuery);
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
    return appointments.filter(a => 
      a.leads?.name?.toLowerCase().includes(s) || 
      a.leads?.company?.toLowerCase().includes(s) ||
      a.notes?.toLowerCase().includes(s)
    );
  }, [appointments, filters.search]);

  const getAppointmentsForSlot = (day: Date, hour: number) => {
    return filteredAppointments.filter(a => {
      const start = parseISO(a.starts_at);
      return isSameDay(start, day) && start.getHours() === hour;
    });
  };

  return (
    <div className="flex flex-col gap-6">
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
                    return (
                      <div key={day.toString()} className="border-l border-border p-1 relative">
                        {slotAppointments.map((apt) => (
                          <AgendaMeetingCard 
                            key={apt.id} 
                            appointment={apt} 
                            onClick={() => setSelectedMeetingId(apt.id)}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AgendaMeetingCard({ appointment }: { appointment: any }) {
  const status = STATUS_MAP[appointment.status] || { label: appointment.status, color: "bg-slate-100" };
  const start = parseISO(appointment.starts_at);

  return (
    <div className={cn(
      "group relative flex flex-col gap-1.5 rounded-lg border bg-background p-2 shadow-sm transition-all hover:shadow-md",
      "mb-1 border-border border-l-4 border-l-primary/40"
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
