import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

/* ---------------- Calendários ---------------- */

export const listCalendars = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: calendars } = await supabase
      .from("calendars")
      .select("id, name, slug, description, duration_minutes, timezone, min_notice_minutes, buffer_minutes, daily_limit, is_default, is_active")
      .eq("organization_id", orgId)
      .order("created_at");
    const ids = (calendars ?? []).map((c: any) => c.id);
    if (!ids.length) return [];
    const [{ data: availability }, { data: rules }, { data: blocks }] = await Promise.all([
      supabase.from("calendar_availability").select("id, calendar_id, weekday, start_time, end_time").in("calendar_id", ids),
      supabase.from("reminder_rules").select("id, calendar_id, offset_minutes, mode, message, is_active").in("calendar_id", ids),
      supabase.from("calendar_blocks").select("id, calendar_id, starts_at, ends_at, reason").in("calendar_id", ids),
    ]);
    return (calendars ?? []).map((c: any) => ({
      ...c,
      availability: (availability ?? []).filter((a: any) => a.calendar_id === c.id).sort((a: any, b: any) => a.weekday - b.weekday),
      rules: (rules ?? []).filter((r: any) => r.calendar_id === c.id).sort((a: any, b: any) => b.offset_minutes - a.offset_minutes),
      blocks: (blocks ?? []).filter((b: any) => b.calendar_id === c.id),
    }));
  });

export const createCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2), durationMinutes: z.number().default(45) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const base = data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const { count } = await supabase.from("calendars").select("id", { count: "exact", head: true }).eq("organization_id", orgId);
    const { data: calendar, error } = await supabase
      .from("calendars")
      .insert({
        organization_id: orgId,
        owner_id: userId,
        name: data.name,
        slug: `${base}-${Math.random().toString(36).slice(2, 6)}`,
        duration_minutes: data.durationMinutes,
        is_default: (count ?? 0) === 0,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("calendar_availability").insert(
      [1, 2, 3, 4, 5].map((weekday) => ({
        organization_id: orgId,
        calendar_id: calendar.id,
        weekday,
        start_time: "09:00",
        end_time: "18:00",
      })),
    );
    await supabase.from("reminder_rules").insert(
      [
        { offset_minutes: 1440, message: "Confirmar reunião (D-1)" },
        { offset_minutes: 180, message: "Enviar lembrete (H-3)" },
        { offset_minutes: 30, message: "Enviar lembrete (H-30)" },
      ].map((r) => ({ organization_id: orgId, calendar_id: calendar.id, mode: "task", ...r })),
    );
    return calendar;
  });

export const updateCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        patch: z.object({
          name: z.string().min(2).optional(),
          description: z.string().nullable().optional(),
          duration_minutes: z.number().min(5).optional(),
          timezone: z.string().optional(),
          min_notice_minutes: z.number().min(0).optional(),
          buffer_minutes: z.number().min(0).optional(),
          daily_limit: z.number().min(1).optional(),
          is_active: z.boolean().optional(),
          is_default: z.boolean().optional(),
        }),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const clean = Object.fromEntries(Object.entries(data.patch).filter(([, v]) => v !== undefined));
    const { error } = await supabase.from("calendars").update(clean as never).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteCalendar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("calendars").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        calendarId: z.string().uuid(),
        rows: z.array(z.object({ weekday: z.number().min(0).max(6), start: z.string(), end: z.string() })),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    await supabase.from("calendar_availability").delete().eq("calendar_id", data.calendarId);
    if (data.rows.length) {
      const { error } = await supabase.from("calendar_availability").insert(
        data.rows.map((r) => ({
          organization_id: orgId,
          calendar_id: data.calendarId,
          weekday: r.weekday,
          start_time: r.start,
          end_time: r.end,
        })),
      );
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const saveReminderRules = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        calendarId: z.string().uuid(),
        rules: z.array(
          z.object({
            offsetMinutes: z.number().min(1),
            mode: z.enum(["task", "off"]),
            message: z.string().optional(),
          }),
        ),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    await supabase.from("reminder_rules").delete().eq("calendar_id", data.calendarId);
    if (data.rules.length) {
      const { error } = await supabase.from("reminder_rules").insert(
        data.rules.map((r) => ({
          organization_id: orgId,
          calendar_id: data.calendarId,
          offset_minutes: r.offsetMinutes,
          mode: r.mode,
          message: r.message ?? null,
          is_active: r.mode !== "off",
        })),
      );
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const addBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ calendarId: z.string().uuid(), startsAt: z.string(), endsAt: z.string(), reason: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("calendar_blocks").insert({
      organization_id: orgId,
      calendar_id: data.calendarId,
      starts_at: data.startsAt,
      ends_at: data.endsAt,
      reason: data.reason ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await context.supabase.from("calendar_blocks").delete().eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Reuniões ---------------- */

export const listAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ from: z.string().optional(), to: z.string().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    let query = supabase
      .from("appointments")
      .select("id, starts_at, ends_at, status, notes, meeting_url, calendar_id, lead_id, leads(id, name, company, whatsapp, email, next_action, next_action_at)")
      .eq("organization_id", orgId)
      .order("starts_at")
      .limit(500);
    if (data.from) query = query.gte("starts_at", data.from);
    if (data.to) query = query.lte("starts_at", data.to);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const listSlots = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ calendarId: z.string().uuid(), days: z.number().default(14) }).parse(input))
  .handler(async ({ data }) => {
    const { computeSlots } = await import("@/lib/scheduling.server");
    return computeSlots(data.calendarId, data.days);
  });

export const scheduleMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ leadId: z.string().uuid(), calendarId: z.string().uuid(), startsAt: z.string(), notes: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { bookAppointment } = await import("@/lib/scheduling.server");
    await bookAppointment({ orgId, leadId: data.leadId, calendarId: data.calendarId, startsAt: data.startsAt, notes: data.notes ?? null });
    return { ok: true };
  });

export const rescheduleMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ appointmentId: z.string().uuid(), startsAt: z.string() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: appointment } = await supabase
      .from("appointments")
      .select("id, lead_id, calendar_id, starts_at, ends_at")
      .eq("id", data.appointmentId)
      .maybeSingle();
    if (!appointment?.lead_id) throw new Error("Reunião não encontrada");
    const duration = new Date(appointment.ends_at).getTime() - new Date(appointment.starts_at).getTime();
    const ends = new Date(new Date(data.startsAt).getTime() + duration).toISOString();

    await supabase.from("appointments").update({ starts_at: data.startsAt, ends_at: ends, status: "scheduled" }).eq("id", data.appointmentId);
    const { moveLeadToStageKey, rebuildMeetingTasks } = await import("@/lib/scheduling.server");
    const { cancelRunsForAppointment, triggerAutomation: fireAutomation } = await import("@/lib/automation/engine.server");
    // remarcação: cancela lembretes da reunião antiga e recalcula com a nova data
    await cancelRunsForAppointment(orgId, appointment.id, "Reunião remarcada");
    await fireAutomation(orgId, "meeting_scheduled", { leadId: appointment.lead_id, appointmentId: appointment.id });
    await moveLeadToStageKey(orgId, appointment.lead_id, "agendado", { meeting_at: data.startsAt });
    await rebuildMeetingTasks(orgId, appointment.lead_id, appointment.calendar_id, data.startsAt);
    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: appointment.lead_id,
      actor_id: userId,
      type: "appointment_rescheduled",
      title: "Reunião remarcada",
      description: new Date(data.startsAt).toISOString(),
    });
    return { ok: true };
  });

export const setAppointmentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        appointmentId: z.string().uuid(),
        status: z.enum(["scheduled", "confirmed", "completed", "no_show", "cancelled"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { data: appointment } = await supabase.from("appointments").select("id, lead_id").eq("id", data.appointmentId).maybeSingle();
    if (!appointment?.lead_id) throw new Error("Reunião não encontrada");

    await supabase.from("appointments").update({ status: data.status }).eq("id", data.appointmentId);
    const { moveLeadToStageKey } = await import("@/lib/scheduling.server");

    const stageByStatus: Record<string, string | null> = {
      scheduled: "agendado",
      confirmed: "confirmado",
      completed: "reuniao_realizada",
      no_show: "no_show",
      cancelled: null,
    };
    const stageKey = stageByStatus[data.status];
    if (stageKey) await moveLeadToStageKey(orgId, appointment.lead_id, stageKey);

    if (data.status === "cancelled") {
      await supabase.from("tasks").update({ status: "cancelled" }).eq("lead_id", appointment.lead_id).eq("status", "pending").in("type", ["reminder", "confirm"]);
    }

    const { triggerAutomation, pauseRunsForLead } = await import("@/lib/automation/engine.server");
    if (data.status === "cancelled") {
      const { cancelRunsForAppointment } = await import("@/lib/automation/engine.server");
      await cancelRunsForAppointment(orgId, appointment.id, "Reunião cancelada");
      await pauseRunsForLead(orgId, appointment.lead_id, "meeting_cancelled", userId);
      await triggerAutomation(orgId, "meeting_cancelled", { leadId: appointment.lead_id, appointmentId: appointment.id });
    }
    if (data.status === "no_show") await triggerAutomation(orgId, "no_show", { leadId: appointment.lead_id, appointmentId: appointment.id });

    await supabase.from("activities").insert({
      organization_id: orgId,
      lead_id: appointment.lead_id,
      actor_id: userId,
      type: "appointment_status",
      title: `Reunião: ${data.status}`,
    });
    return { ok: true };
  });

/* ---------------- Agenda pública ---------------- */

export const getPublicCalendar = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string().max(120) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: calendar } = await supabaseAdmin
      .from("calendars")
      .select("id, name, description, duration_minutes, timezone, organization_id, is_active")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!calendar || !calendar.is_active) return null;
    const { data: org } = await supabaseAdmin.from("organizations").select("name").eq("id", calendar.organization_id).maybeSingle();
    const { computeSlots } = await import("@/lib/scheduling.server");
    const slots = await computeSlots(calendar.id, 21);
    const { getPublicPixelId } = await import("@/lib/meta.server");
    const metaPixelId = await getPublicPixelId(calendar.organization_id);

    return {
      metaPixelId,
      calendar: {
        id: calendar.id,
        name: calendar.name,
        description: calendar.description,
        duration: calendar.duration_minutes,
        timezone: calendar.timezone,
      },
      organization: org?.name ?? "",
      slots,
    };
  });

export const bookPublicSlot = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        slug: z.string().max(120),
        startsAt: z.string(),
        contact: z.object({
          name: z.string().min(2).max(120),
          whatsapp: z.string().max(40).optional(),
          email: z.string().max(160).optional(),
          company: z.string().max(160).optional(),
        }),
        tracking: z.record(z.string().max(500)).default({}),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { computeSlots, findOrCreateLead, bookAppointment } = await import("@/lib/scheduling.server");

    const { data: calendar } = await supabaseAdmin
      .from("calendars")
      .select("id, organization_id, is_active")
      .eq("slug", data.slug)
      .maybeSingle();
    if (!calendar || !calendar.is_active) throw new Error("Agenda indisponível");

    const slots = await computeSlots(calendar.id, 30);
    if (!slots.some((s) => s.start === data.startsAt)) throw new Error("Horário indisponível. Escolha outro.");

    const leadId = await findOrCreateLead(
      calendar.organization_id,
      {
        name: data.contact.name,
        whatsapp: data.contact.whatsapp ?? null,
        email: data.contact.email ?? null,
        company: data.contact.company ?? null,
      },
      data.tracking,
    );
    await bookAppointment({
      orgId: calendar.organization_id,
      calendarId: calendar.id,
      leadId,
      startsAt: data.startsAt,
    });
    return { ok: true, startsAt: data.startsAt };
  });
