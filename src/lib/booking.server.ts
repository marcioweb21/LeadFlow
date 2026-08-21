/**
 * Motor de agendamento do Lead Flow.
 *
 * Toda decisão de disponibilidade acontece aqui (servidor): janela móvel,
 * expansão automática, antecedência mínima, bloqueios, limite diário, buffer,
 * duração e conflito de horário. O frontend apenas exibe o resultado — a
 * confirmação sempre revalida o slot antes de reservar.
 */

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { zonedParts, zonedToUtc } from "@/lib/scheduling.server";

export type DayStatus =
  | "AVAILABLE"
  | "PARTIALLY_AVAILABLE"
  | "FULLY_BOOKED"
  | "PAST"
  | "WINDOW_RESTRICTED"
  | "MANUALLY_BLOCKED"
  | "NON_WORKING_DAY";

export type DayInfo = { date: string; status: DayStatus; slots: number };
export type SlotInfo = { start: string; end: string; available: boolean };

export type BookingCalendar = {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  subtitle: string | null;
  duration_minutes: number;
  timezone: string;
  min_notice_minutes: number;
  buffer_minutes: number;
  daily_limit: number;
  window_days: number;
  max_window_days: number;
  allow_same_day: boolean;
  auto_expand: boolean;
  expand_threshold: number;
  expand_step: number;
  owner_id: string | null;
  is_active: boolean;
};

const CALENDAR_FIELDS =
  "id, organization_id, name, slug, description, subtitle, duration_minutes, timezone, min_notice_minutes, buffer_minutes, daily_limit, window_days, max_window_days, allow_same_day, auto_expand, expand_threshold, expand_step, owner_id, is_active";

export async function loadCalendarBySlug(slug: string): Promise<BookingCalendar | null> {
  const { data } = await supabaseAdmin.from("calendars").select(CALENDAR_FIELDS).eq("slug", slug).maybeSingle();
  return (data as BookingCalendar | null) ?? null;
}

export async function loadCalendarById(id: string): Promise<BookingCalendar | null> {
  const { data } = await supabaseAdmin.from("calendars").select(CALENDAR_FIELDS).eq("id", id).maybeSingle();
  return (data as BookingCalendar | null) ?? null;
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function dateKey(y: number, m: number, d: number) {
  return `${y}-${pad(m)}-${pad(d)}`;
}
function timeToMinutes(t: string) {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}

type Interval = { s: number; e: number };

async function loadContext(calendar: BookingCalendar, fromIso: string, toIso: string) {
  const [{ data: availability }, { data: blocks }, { data: appointments }] = await Promise.all([
    supabaseAdmin.from("calendar_availability").select("weekday, start_time, end_time").eq("calendar_id", calendar.id),
    supabaseAdmin
      .from("calendar_blocks")
      .select("starts_at, ends_at")
      .eq("calendar_id", calendar.id)
      .lt("starts_at", toIso)
      .gt("ends_at", fromIso),
    supabaseAdmin
      .from("appointments")
      .select("id, starts_at, ends_at, status")
      .eq("calendar_id", calendar.id)
      .in("status", ["scheduled", "confirmed", "rescheduled"])
      .lt("starts_at", toIso)
      .gte("starts_at", fromIso),
  ]);
  return {
    availability: availability ?? [],
    blocks: ((blocks ?? []) as { starts_at: string; ends_at: string }[]).map<Interval>((b) => ({
      s: new Date(b.starts_at).getTime(),
      e: new Date(b.ends_at).getTime(),
    })),
    busy: ((appointments ?? []) as { starts_at: string; ends_at: string }[]).map<Interval>((a) => ({
      s: new Date(a.starts_at).getTime(),
      e: new Date(a.ends_at).getTime(),
    })),
  };
}

type DayComputation = { status: DayStatus; slots: SlotInfo[] };

function computeDay(
  calendar: BookingCalendar,
  y: number,
  m: number,
  d: number,
  ctx: { availability: { weekday: number; start_time: string; end_time: string }[]; blocks: Interval[]; busy: (Interval & { id?: string })[] },
  bounds: { todayKey: string; lastAllowedKey: string; earliest: number },
  excludeAppointmentId?: string,
): DayComputation {
  const key = dateKey(y, m, d);
  if (key < bounds.todayKey) return { status: "PAST", slots: [] };
  if (key > bounds.lastAllowedKey) return { status: "WINDOW_RESTRICTED", slots: [] };
  if (!calendar.allow_same_day && key === bounds.todayKey) return { status: "WINDOW_RESTRICTED", slots: [] };

  // weekday do dia no fuso da agenda
  const probe = zonedToUtc(y, m, d, 12, 0, calendar.timezone);
  const weekday = zonedParts(probe, calendar.timezone).weekday;
  const ranges = ctx.availability.filter((a) => a.weekday === weekday);
  if (!ranges.length) return { status: "NON_WORKING_DAY", slots: [] };

  const step = calendar.duration_minutes + calendar.buffer_minutes;
  const slots: SlotInfo[] = [];
  let blockedByAdmin = 0;

  for (const range of ranges) {
    const from = timeToMinutes(range.start_time);
    const to = timeToMinutes(range.end_time);
    for (let minutes = from; minutes + calendar.duration_minutes <= to; minutes += step) {
      const start = zonedToUtc(y, m, d, Math.floor(minutes / 60), minutes % 60, calendar.timezone);
      const end = new Date(start.getTime() + calendar.duration_minutes * 60000);
      const overlapsBusy = ctx.busy.some((b) => b.id !== excludeAppointmentId && start.getTime() < b.e && end.getTime() > b.s);
      const overlapsBlock = ctx.blocks.some((b) => start.getTime() < b.e && end.getTime() > b.s);
      if (overlapsBlock) blockedByAdmin++;
      const tooSoon = start.getTime() < bounds.earliest;
      slots.push({
        start: start.toISOString(),
        end: end.toISOString(),
        available: !overlapsBusy && !overlapsBlock && !tooSoon,
      });
    }
  }

  if (!slots.length) return { status: "NON_WORKING_DAY", slots: [] };

  const bookedToday = ctx.busy.filter((b) => {
    const p = zonedParts(new Date(b.s), calendar.timezone);
    return dateKey(p.year, p.month, p.day) === key;
  }).length;
  if (bookedToday >= calendar.daily_limit) return { status: "FULLY_BOOKED", slots: slots.map((s) => ({ ...s, available: false })) };

  const free = slots.filter((s) => s.available).length;
  if (free === 0) {
    if (blockedByAdmin >= slots.length) return { status: "MANUALLY_BLOCKED", slots };
    return { status: "FULLY_BOOKED", slots };
  }
  return { status: free === slots.length ? "AVAILABLE" : "PARTIALLY_AVAILABLE", slots };
}

/**
 * Janela móvel: sempre relativa a HOJE, avança sozinha a cada virada de dia.
 * Com expansão automática ativa, cresce em passos enquanto a ocupação da janela
 * atual passar do percentual configurado — nunca além da janela máxima.
 */
export async function effectiveWindowDays(calendar: BookingCalendar): Promise<number> {
  const base = Math.max(1, calendar.window_days);
  const max = Math.max(base, calendar.max_window_days);
  if (!calendar.auto_expand) return Math.min(base, max);

  const now = Date.now();
  const from = new Date(now).toISOString();
  let windowDays = Math.min(base, max);

  for (let guard = 0; guard < 30; guard++) {
    const to = new Date(now + (windowDays + 1) * 86400000).toISOString();
    const ctx = await loadContext(calendar, from, to);
    const bounds = boundsFor(calendar, windowDays);
    let total = 0;
    let free = 0;
    for (let i = 0; i < windowDays; i++) {
      const p = zonedParts(new Date(now + i * 86400000), calendar.timezone);
      const day = computeDay(calendar, p.year, p.month, p.day, ctx, bounds);
      total += day.slots.length;
      free += day.slots.filter((s) => s.available).length;
    }
    if (!total) break;
    const occupancy = ((total - free) / total) * 100;
    if (occupancy < calendar.expand_threshold || windowDays >= max) break;
    windowDays = Math.min(max, windowDays + Math.max(1, calendar.expand_step));
  }
  return windowDays;
}

function boundsFor(calendar: BookingCalendar, windowDays: number) {
  const now = Date.now();
  const today = zonedParts(new Date(now), calendar.timezone);
  const last = zonedParts(new Date(now + (windowDays - 1) * 86400000), calendar.timezone);
  return {
    todayKey: dateKey(today.year, today.month, today.day),
    lastAllowedKey: dateKey(last.year, last.month, last.day),
    earliest: now + calendar.min_notice_minutes * 60000,
  };
}

/** Estado de cada dia de um mês (o lead vê o mês inteiro, com os dias bloqueados visíveis). */
export async function getMonthAvailability(calendar: BookingCalendar, year: number, month: number, excludeAppointmentId?: string) {
  const windowDays = await effectiveWindowDays(calendar);
  const bounds = boundsFor(calendar, windowDays);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const from = zonedToUtc(year, month, 1, 0, 0, calendar.timezone).toISOString();
  const to = new Date(zonedToUtc(year, month, daysInMonth, 23, 59, calendar.timezone).getTime() + 60000).toISOString();
  const ctx = await loadContext(calendar, from, to);

  const days: DayInfo[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const computed = computeDay(calendar, year, month, d, ctx, bounds, excludeAppointmentId);
    days.push({
      date: dateKey(year, month, d),
      status: computed.status,
      slots: computed.slots.filter((s) => s.available).length,
    });
  }
  return { days, windowDays, lastAllowedDate: bounds.lastAllowedKey, todayDate: bounds.todayKey };
}

/** Horários de um dia específico (inclui os indisponíveis para exibição bloqueada). */
export async function getDaySlots(calendar: BookingCalendar, date: string, excludeAppointmentId?: string): Promise<{ status: DayStatus; slots: SlotInfo[] }> {
  const [y, m, d] = date.split("-").map(Number);
  const windowDays = await effectiveWindowDays(calendar);
  const bounds = boundsFor(calendar, windowDays);
  const from = zonedToUtc(y!, m!, d!, 0, 0, calendar.timezone).toISOString();
  const to = new Date(zonedToUtc(y!, m!, d!, 23, 59, calendar.timezone).getTime() + 60000).toISOString();
  const ctx = await loadContext(calendar, from, to);
  const computed = computeDay(calendar, y!, m!, d!, ctx, bounds, excludeAppointmentId);
  return { status: computed.status, slots: computed.slots };
}

/** Revalidação final: o slot precisa existir e estar livre neste instante. */
export async function assertSlotBookable(calendar: BookingCalendar, startsAt: string, excludeAppointmentId?: string) {
  const p = zonedParts(new Date(startsAt), calendar.timezone);
  const { slots } = await getDaySlots(calendar, dateKey(p.year, p.month, p.day), excludeAppointmentId);
  const slot = slots.find((s) => s.start === new Date(startsAt).toISOString());
  if (!slot) throw new Error("Horário inválido para esta agenda. Escolha outro horário.");
  if (!slot.available) throw new Error("Esse horário acabou de ser reservado. Escolha outro horário.");
  return slot;
}

/** Erro de conflito vindo da trava de dupla reserva do banco. */
export function isDoubleBooking(error: { code?: string; message?: string } | null) {
  return error?.code === "23P01" || (error?.message ?? "").includes("appointments_no_double_booking");
}

export async function logAppointmentEvent(params: {
  orgId: string;
  name: string;
  calendarId?: string | null;
  appointmentId?: string | null;
  leadId?: string | null;
  sessionId?: string | null;
  payload?: Record<string, unknown>;
}) {
  await supabaseAdmin.from("appointment_events").insert({
    organization_id: params.orgId,
    calendar_id: params.calendarId ?? null,
    appointment_id: params.appointmentId ?? null,
    lead_id: params.leadId ?? null,
    name: params.name,
    session_id: params.sessionId ?? null,
    payload: (params.payload ?? {}) as never,
  });
}

/* ------------------------------------------------------------------ */
/* Reserva, reagendamento e cancelamento                               */
/* ------------------------------------------------------------------ */

export type AppointmentRecord = { id: string; manage_token: string; starts_at: string; ends_at: string };

/** Cria a reunião já revalidando o slot e confiando na trava do banco contra dupla reserva. */
export async function createAppointment(params: {
  calendar: BookingCalendar;
  leadId: string;
  startsAt: string;
  notes?: string | null;
  source?: string | null;
  quizId?: string | null;
  funnelId?: string | null;
}): Promise<AppointmentRecord> {
  const { calendar } = params;
  await assertSlotBookable(calendar, params.startsAt);

  const start = new Date(params.startsAt).toISOString();
  const ends = new Date(new Date(start).getTime() + calendar.duration_minutes * 60000).toISOString();

  const { data: appointment, error } = await supabaseAdmin
    .from("appointments")
    .insert({
      organization_id: calendar.organization_id,
      calendar_id: calendar.id,
      lead_id: params.leadId,
      owner_id: calendar.owner_id,
      starts_at: start,
      ends_at: ends,
      status: "scheduled",
      timezone: calendar.timezone,
      notes: params.notes ?? null,
      source: params.source ?? null,
      quiz_id: params.quizId ?? null,
      funnel_id: params.funnelId ?? null,
    } as never)
    .select("id, manage_token, starts_at, ends_at")
    .single();

  if (error) {
    if (isDoubleBooking(error)) throw new Error("Esse horário acabou de ser reservado. Escolha outro horário.");
    throw new Error(error.message);
  }

  const { moveLeadToStageKey, rebuildMeetingTasks, notifyOrg } = await import("@/lib/scheduling.server");
  await moveLeadToStageKey(calendar.organization_id, params.leadId, "agendado", {
    meeting_at: start,
    scheduled_at: new Date().toISOString(),
  });
  await rebuildMeetingTasks(calendar.organization_id, params.leadId, calendar.id, start);
  await supabaseAdmin.from("activities").insert({
    organization_id: calendar.organization_id,
    lead_id: params.leadId,
    type: "appointment_created",
    title: "Reunião agendada",
    description: start,
  });
  await notifyOrg(calendar.organization_id, "Nova reunião agendada", start, "appointment", params.leadId);
  await logAppointmentEvent({
    orgId: calendar.organization_id,
    name: "AppointmentCreated",
    calendarId: calendar.id,
    appointmentId: appointment.id,
    leadId: params.leadId,
    payload: { starts_at: start },
  });

  return appointment as AppointmentRecord;
}

/**
 * Reagenda: libera imediatamente o horário anterior, reserva o novo, recria os
 * lembretes, atualiza CRM/pipeline e guarda o histórico completo.
 */
export async function rescheduleAppointment(params: {
  appointmentId: string;
  startsAt: string;
  durationMinutes?: number | undefined;
  ownerId?: string | null | undefined;
  reason?: string | null | undefined;
  changedBy?: string | null;
  changedByLead?: boolean;
}) {
  const { data: appointment } = await supabaseAdmin
    .from("appointments")
    .select("id, organization_id, calendar_id, lead_id, owner_id, starts_at, status, reschedule_count")
    .eq("id", params.appointmentId)
    .maybeSingle();
  if (!appointment) throw new Error("Reunião não encontrada");
  if (appointment.status === "cancelled") throw new Error("Esta reunião foi cancelada.");
  if (!appointment.calendar_id) throw new Error("Reunião sem agenda vinculada");

  const calendar = await loadCalendarById(appointment.calendar_id);
  if (!calendar || !calendar.is_active) throw new Error("Agenda indisponível");

  await assertSlotBookable(calendar, params.startsAt, appointment.id);
  const duration = params.durationMinutes ?? calendar.duration_minutes;
  const start = new Date(params.startsAt).toISOString();
  const ends = new Date(new Date(start).getTime() + duration * 60000).toISOString();
  const previous = appointment.starts_at;

  const { error } = await supabaseAdmin
    .from("appointments")
    .update({
      starts_at: start,
      ends_at: ends,
      owner_id: params.ownerId ?? appointment.owner_id,
      status: "rescheduled",
      rescheduled_from: previous,
      reschedule_count: (appointment.reschedule_count ?? 0) + 1,
    } as never)
    .eq("id", appointment.id);
  if (error) {
    if (isDoubleBooking(error)) throw new Error("Esse horário acabou de ser reservado. Escolha outro horário.");
    throw new Error(error.message);
  }

  await supabaseAdmin.from("appointment_reschedules").insert({
    organization_id: appointment.organization_id,
    appointment_id: appointment.id,
    lead_id: appointment.lead_id,
    previous_starts_at: previous,
    new_starts_at: start,
    changed_by: params.changedBy ?? null,
    changed_by_lead: params.changedByLead ?? false,
    reason: params.reason ?? null,
  } as never);

  if (appointment.lead_id) {
    const { moveLeadToStageKey, rebuildMeetingTasks } = await import("@/lib/scheduling.server");
    await moveLeadToStageKey(appointment.organization_id, appointment.lead_id, "agendado", { meeting_at: start });
    await rebuildMeetingTasks(appointment.organization_id, appointment.lead_id, calendar.id, start);
    await supabaseAdmin.from("activities").insert({
      organization_id: appointment.organization_id,
      lead_id: appointment.lead_id,
      actor_id: params.changedBy ?? null,
      type: "appointment_rescheduled",
      title: "Reunião remarcada",
      description: JSON.stringify({ de: previous, para: start, motivo: params.reason ?? null }),
    });
  }

  await logAppointmentEvent({
    orgId: appointment.organization_id,
    name: "AppointmentRescheduled",
    calendarId: calendar.id,
    appointmentId: appointment.id,
    leadId: appointment.lead_id,
    payload: { from: previous, to: start, reason: params.reason ?? null },
  });

  return { ok: true, startsAt: start };
}

/** Cancela a reunião, libera o horário e cancela os lembretes pendentes. */
export async function cancelAppointment(params: {
  appointmentId: string;
  reason?: string | null;
  actorId?: string | null;
}) {
  const { data: appointment } = await supabaseAdmin
    .from("appointments")
    .select("id, organization_id, calendar_id, lead_id, starts_at, status")
    .eq("id", params.appointmentId)
    .maybeSingle();
  if (!appointment) throw new Error("Reunião não encontrada");
  if (appointment.status === "cancelled") return { ok: true };

  await supabaseAdmin
    .from("appointments")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString(), cancel_reason: params.reason ?? null } as never)
    .eq("id", appointment.id);

  if (appointment.lead_id) {
    await supabaseAdmin
      .from("tasks")
      .update({ status: "cancelled" })
      .eq("lead_id", appointment.lead_id)
      .eq("status", "pending")
      .in("type", ["reminder", "confirm"]);
    await supabaseAdmin.from("activities").insert({
      organization_id: appointment.organization_id,
      lead_id: appointment.lead_id,
      actor_id: params.actorId ?? null,
      type: "appointment_cancelled",
      title: "Reunião cancelada",
      description: JSON.stringify({ starts_at: appointment.starts_at, motivo: params.reason ?? null }),
    });
  }

  await logAppointmentEvent({
    orgId: appointment.organization_id,
    name: "AppointmentCancelled",
    calendarId: appointment.calendar_id,
    appointmentId: appointment.id,
    leadId: appointment.lead_id,
    payload: { reason: params.reason ?? null },
  });

  return { ok: true };
}
