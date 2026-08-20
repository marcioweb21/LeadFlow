import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Loader2 } from "lucide-react";
import { getBookingDay, getBookingMonth, trackBookingEvent } from "@/lib/booking.functions";
import type { DayInfo, DayStatus, SlotInfo } from "@/lib/booking.server";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export type BookingContact = { name: string; whatsapp: string; email: string; company: string };

const STATUS_HINT: Record<DayStatus, string> = {
  AVAILABLE: "Horários disponíveis",
  PARTIALLY_AVAILABLE: "Poucos horários",
  FULLY_BOOKED: "Agenda cheia",
  PAST: "Data passada",
  WINDOW_RESTRICTED: "Fora do período liberado",
  MANUALLY_BLOCKED: "Bloqueado",
  NON_WORKING_DAY: "Sem atendimento",
};

function isSelectable(status: DayStatus) {
  return status === "AVAILABLE" || status === "PARTIALLY_AVAILABLE";
}

function formatTime(iso: string, timezone: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: timezone });
}

export function BookingWidget({
  slug,
  timezone,
  duration,
  contact,
  hideContactFields,
  submitting,
  onConfirm,
  confirmLabel = "Confirmar agendamento",
}: {
  slug: string;
  timezone: string;
  duration: number;
  contact?: Partial<BookingContact>;
  hideContactFields?: boolean;
  submitting?: boolean;
  confirmLabel?: string;
  onConfirm: (payload: { startsAt: string; contact: BookingContact; notes: string }) => void;
}) {
  const fetchMonth = useServerFn(getBookingMonth);
  const fetchDay = useServerFn(getBookingDay);
  const track = useServerFn(trackBookingEvent);

  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() + 1 });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [form, setForm] = useState<BookingContact>({
    name: contact?.name ?? "",
    whatsapp: contact?.whatsapp ?? "",
    email: contact?.email ?? "",
    company: contact?.company ?? "",
  });
  const [notes, setNotes] = useState("");

  const monthQuery = useQuery({
    queryKey: ["booking-month", slug, cursor.year, cursor.month],
    queryFn: () => fetchMonth({ data: { slug, year: cursor.year, month: cursor.month } }),
    staleTime: 30_000,
  });

  const dayQuery = useQuery({
    queryKey: ["booking-day", slug, selectedDay],
    queryFn: () => fetchDay({ data: { slug, date: selectedDay! } }),
    enabled: Boolean(selectedDay),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    track({ data: { slug, name: "AppointmentPageView", payload: {} } }).catch(() => {});
  }, [slug]);

  const days: DayInfo[] = monthQuery.data?.days ?? [];
  const dayMap = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);

  const grid = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month - 1, 1));
    const offset = first.getUTCDay();
    const total = new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate();
    const cells: (DayInfo | null)[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= total; d++) {
      const key = `${cursor.year}-${String(cursor.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push(dayMap.get(key) ?? { date: key, status: "WINDOW_RESTRICTED", slots: 0 });
    }
    return cells;
  }, [cursor, dayMap]);

  const shiftMonth = (delta: number) => {
    setSelectedDay(null);
    setSelectedSlot(null);
    setCursor((c) => {
      const next = new Date(Date.UTC(c.year, c.month - 1 + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 };
    });
  };

  const pickDay = (day: DayInfo) => {
    if (!isSelectable(day.status)) return;
    setSelectedDay(day.date);
    setSelectedSlot(null);
    track({ data: { slug, name: "AppointmentDateSelected", payload: { date: day.date } } }).catch(() => {});
  };

  const pickSlot = (slot: SlotInfo) => {
    if (!slot.available) return;
    setSelectedSlot(slot.start);
    track({ data: { slug, name: "AppointmentTimeSelected", payload: { slot: slot.start } } }).catch(() => {});
  };

  const confirm = () => {
    if (!selectedSlot) {
      toast.error("Escolha um horário disponível.");
      return;
    }
    if (form.name.trim().length < 2) {
      toast.error("Informe seu nome completo.");
      return;
    }
    if (!hideContactFields && !form.whatsapp.trim() && !form.email.trim()) {
      toast.error("Informe WhatsApp ou e-mail para o contato.");
      return;
    }
    onConfirm({ startsAt: selectedSlot, contact: form, notes });
  };

  const selectedLabel = selectedDay
    ? new Date(`${selectedDay}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
    : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      {/* Calendário */}
      <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => shiftMonth(-1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-border/70 text-muted-foreground transition hover:bg-muted"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="text-base font-semibold capitalize">
            {MONTHS[cursor.month - 1]} <span className="text-muted-foreground">{cursor.year}</span>
          </p>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => shiftMonth(1)}
            className="grid h-9 w-9 place-items-center rounded-full border border-border/70 text-muted-foreground transition hover:bg-muted"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {grid.map((day, index) =>
            !day ? (
              <span key={`empty-${index}`} />
            ) : (
              <button
                key={day.date}
                type="button"
                onClick={() => pickDay(day)}
                disabled={!isSelectable(day.status)}
                title={STATUS_HINT[day.status]}
                aria-label={`${day.date} — ${STATUS_HINT[day.status]}`}
                className={cn(
                  "relative aspect-square rounded-2xl text-sm font-medium transition",
                  isSelectable(day.status)
                    ? "bg-primary/10 text-foreground hover:bg-primary/20"
                    : "cursor-not-allowed text-muted-foreground/50 line-through",
                  day.status === "FULLY_BOOKED" && "bg-muted/60 no-underline line-through",
                  selectedDay === day.date && "bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                {Number(day.date.slice(-2))}
                {day.status === "PARTIALLY_AVAILABLE" && selectedDay !== day.date ? (
                  <span className="absolute bottom-1.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary" />
                ) : null}
              </button>
            ),
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-primary/40" /> Disponível</span>
          <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" /> Sem horários</span>
          {monthQuery.data ? <span>Janela liberada: {monthQuery.data.windowDays} dias</span> : null}
        </div>
      </div>

      {/* Horários + confirmação */}
      <div className="rounded-3xl border border-border/70 bg-card p-5 shadow-sm sm:p-6">
        {!selectedDay ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <CalendarDays className="h-8 w-8 opacity-50" />
            <p className="text-sm">Selecione uma data no calendário para ver os horários.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold capitalize">{selectedLabel}</p>
                <p className="text-xs text-muted-foreground">
                  <Clock className="mr-1 inline h-3 w-3" />
                  {duration} min · {timezone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { setSelectedDay(null); setSelectedSlot(null); }}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3 w-3" /> voltar
              </button>
            </div>

            {dayQuery.isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : (dayQuery.data?.slots.length ?? 0) === 0 ? (
              <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">Nenhum horário para esta data.</p>
            ) : (
              <div className="grid max-h-[240px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {dayQuery.data!.slots.map((slot) => (
                  <button
                    key={slot.start}
                    type="button"
                    onClick={() => pickSlot(slot)}
                    disabled={!slot.available}
                    className={cn(
                      "rounded-xl border px-2 py-2.5 text-sm font-medium transition",
                      slot.available
                        ? "border-border/70 hover:border-primary hover:bg-primary/10"
                        : "cursor-not-allowed border-transparent bg-muted/50 text-muted-foreground/50 line-through",
                      selectedSlot === slot.start && "border-primary bg-primary text-primary-foreground hover:bg-primary",
                    )}
                  >
                    {formatTime(slot.start, timezone)}
                  </button>
                ))}
              </div>
            )}

            {selectedSlot ? (
              <div className="space-y-3 border-t border-border/60 pt-4">
                {!hideContactFields ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="bk-name">Nome completo</Label>
                      <Input id="bk-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bk-whats">WhatsApp</Label>
                      <Input id="bk-whats" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bk-email">E-mail</Label>
                      <Input id="bk-email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                    </div>
                  </div>
                ) : null}
                <div className="space-y-1.5">
                  <Label htmlFor="bk-notes">Observações (opcional)</Label>
                  <Input id="bk-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Algo que devemos saber antes?" />
                </div>
                <Button className="w-full rounded-xl" size="lg" onClick={confirm} disabled={submitting}>
                  {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CalendarCheck className="mr-2 h-4 w-4" />}
                  {confirmLabel}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
