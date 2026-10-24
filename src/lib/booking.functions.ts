import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** Dados públicos da agenda (nunca expõe token, lead ou configuração sensível). */
export const getBookingPage = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string().max(120) }).parse(input))
  .handler(async ({ data }) => {
    const { loadCalendarBySlug, effectiveWindowDays } = await import("@/lib/booking.server");
    const calendar = await loadCalendarBySlug(data.slug);
    if (!calendar || !calendar.is_active) return null;

    // Consultas independentes, todas escopadas pelo workspace da própria agenda → em paralelo.
    const [{ supabaseAdmin }, { resolvePixelId }] = await Promise.all([
      import("@/integrations/supabase/client.server"),
      import("@/lib/meta.server"),
    ]);
    const [{ data: org }, metaPixelId, windowDays] = await Promise.all([
      supabaseAdmin.from("organizations").select("name").eq("id", calendar.organization_id).maybeSingle(),
      resolvePixelId(calendar.organization_id, null),
      effectiveWindowDays(calendar),
    ]);

    return {
      metaPixelId,
      organization: org?.name ?? "",
      windowDays,
      calendar: {
        id: calendar.id,
        name: calendar.name,
        slug: calendar.slug,
        description: calendar.description,
        subtitle: calendar.subtitle,
        duration: calendar.duration_minutes,
        timezone: calendar.timezone,
      },
    };
  });

export const getBookingMonth = createServerFn({ method: "GET" })
  .inputValidator((input) =>
    z.object({ slug: z.string().max(120), year: z.number().int().min(2020).max(2100), month: z.number().int().min(1).max(12) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { loadCalendarBySlug, getMonthAvailability } = await import("@/lib/booking.server");
    const calendar = await loadCalendarBySlug(data.slug);
    if (!calendar || !calendar.is_active) throw new Error("Agenda indisponível");
    return getMonthAvailability(calendar, data.year, data.month);
  });

export const getBookingDay = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ slug: z.string().max(120), date: dateSchema }).parse(input))
  .handler(async ({ data }) => {
    const { loadCalendarBySlug, getDaySlots } = await import("@/lib/booking.server");
    const calendar = await loadCalendarBySlug(data.slug);
    if (!calendar || !calendar.is_active) throw new Error("Agenda indisponível");
    return getDaySlots(calendar, data.date);
  });

/** Analytics do funil de agendamento (page view, seleção de data/horário). */
export const trackBookingEvent = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        slug: z.string().max(120),
        name: z.enum(["AppointmentPageView", "AppointmentDateSelected", "AppointmentTimeSelected"]),
        sessionId: z.string().max(80).optional(),
        payload: z.record(z.string().max(200)).default({}),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { loadCalendarBySlug, logAppointmentEvent } = await import("@/lib/booking.server");
    const calendar = await loadCalendarBySlug(data.slug);
    if (!calendar) return { ok: false };
    await logAppointmentEvent({
      orgId: calendar.organization_id,
      calendarId: calendar.id,
      name: data.name,
      sessionId: data.sessionId ?? null,
      payload: data.payload,
    });
    return { ok: true };
  });

export const createBooking = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        slug: z.string().max(120),
        startsAt: z.string().max(40),
        contact: z.object({
          name: z.string().min(2).max(120),
          whatsapp: z.string().max(40).optional(),
          email: z.string().max(160).optional(),
          company: z.string().max(160).optional(),
        }),
        notes: z.string().max(1000).optional(),
        quizId: z.string().uuid().optional(),
        tracking: z.record(z.string().max(500)).default({}),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { loadCalendarBySlug, createAppointment } = await import("@/lib/booking.server");
    const calendar = await loadCalendarBySlug(data.slug);
    if (!calendar || !calendar.is_active) throw new Error("Agenda indisponível");

    const { findOrCreateLead } = await import("@/lib/scheduling.server");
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

    const appointment = await createAppointment({
      calendar,
      leadId,
      startsAt: data.startsAt,
      notes: data.notes ?? null,
      source: data.tracking["utm_source"] ?? "Agenda",
      quizId: data.quizId ?? null,
    });

    return {
      ok: true,
      manageToken: appointment.manage_token,
      startsAt: appointment.starts_at,
      endsAt: appointment.ends_at,
      calendar: { name: calendar.name, duration: calendar.duration_minutes, timezone: calendar.timezone, slug: calendar.slug },
    };
  });

/* ---------------- Link seguro do lead ---------------- */

const tokenSchema = z.string().min(24).max(120).regex(/^[a-f0-9]+$/);

export const getManagedAppointment = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ token: tokenSchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: appointment } = await supabaseAdmin
      .from("appointments")
      .select("id, starts_at, ends_at, status, timezone, reschedule_count, calendar_id, lead_id")
      .eq("manage_token", data.token)
      .maybeSingle();
    if (!appointment) return null;

    const { loadCalendarById } = await import("@/lib/booking.server");
    const calendar = appointment.calendar_id ? await loadCalendarById(appointment.calendar_id) : null;
    const { data: lead } = appointment.lead_id
      ? await supabaseAdmin.from("leads").select("name").eq("id", appointment.lead_id).maybeSingle()
      : { data: null };

    // Nunca devolve ids internos do lead nem dados de outros registros.
    return {
      appointment: {
        startsAt: appointment.starts_at,
        endsAt: appointment.ends_at,
        status: appointment.status,
        timezone: appointment.timezone,
        rescheduleCount: appointment.reschedule_count,
      },
      leadName: lead?.name ?? null,
      calendar: calendar
        ? { name: calendar.name, slug: calendar.slug, duration: calendar.duration_minutes, timezone: calendar.timezone }
        : null,
    };
  });

export const rescheduleByToken = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: tokenSchema, startsAt: z.string().max(40), reason: z.string().max(300).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: appointment } = await supabaseAdmin.from("appointments").select("id").eq("manage_token", data.token).maybeSingle();
    if (!appointment) throw new Error("Reunião não encontrada");
    const { rescheduleAppointment } = await import("@/lib/booking.server");
    return rescheduleAppointment({
      appointmentId: appointment.id,
      startsAt: data.startsAt,
      reason: data.reason ?? null,
      changedByLead: true,
    });
  });

export const cancelByToken = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ token: tokenSchema, reason: z.string().max(300).optional() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: appointment } = await supabaseAdmin.from("appointments").select("id").eq("manage_token", data.token).maybeSingle();
    if (!appointment) throw new Error("Reunião não encontrada");
    const { cancelAppointment } = await import("@/lib/booking.server");
    return cancelAppointment({ appointmentId: appointment.id, reason: data.reason ?? null });
  });
