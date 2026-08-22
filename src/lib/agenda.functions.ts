import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const listAgendaAppointments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        startDate: z.string(), // ISO
        endDate: z.string(),   // ISO
        ownerId: z.string().optional(),
        status: z.string().optional(),
        type: z.string().optional(),
        pipelineId: z.string().optional(),
        source: z.string().optional(),
        onlyMine: z.boolean().default(false),
      })
      .parse(input)
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    
    // Pegar orgId
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).single();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");
    const orgId = profile.organization_id;

    let query = supabase
      .from("appointments")
      .select(`
        id,
        starts_at,
        ends_at,
        status,
        notes,
        source,
        timezone,
        owner_id,
        calendar_id,
        lead_id,
        leads!inner (
          id,
          name,
          company,
          source,
          deal_value,
          pipeline_id,
          stage_id,
          owner_id
        )
      `)
      .eq("organization_id", orgId)
      .gte("starts_at", data.startDate)
      .lte("starts_at", data.endDate)
      .order("starts_at", { ascending: true });

    if (data.onlyMine) {
      query = query.eq("owner_id", userId);
    } else if (data.ownerId && data.ownerId !== "all") {
      query = query.eq("owner_id", data.ownerId);
    }

    if (data.status && data.status !== "all") {
      query = query.eq("status", data.status);
    }

    if (data.source && data.source !== "all") {
      query = query.eq("source", data.source);
    }

    const { data: appointments, error } = await query;
    if (error) throw new Error(error.message);

    // Buscar nomes dos responsáveis para os avatares
    const ownerIds = Array.from(new Set((appointments || []).map((a: any) => a.owner_id).filter(Boolean)));
    let ownerNames = new Map<string, string>();
    if (ownerIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", ownerIds);
      (profiles || []).forEach((p: any) => {
        ownerNames.set(p.id, p.full_name || p.email || "Sem nome");
      });
    }

    return (appointments || []).map((a: any) => ({
      ...a,
      owner_name: a.owner_id ? ownerNames.get(a.owner_id) : null,
    }));
  });

export const getAvailableSlots = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        calendarId: z.string().uuid(),
        date: z.string(), // YYYY-MM-DD
        excludeAppointmentId: z.string().uuid().optional(),
      })
      .parse(input)
  )
  .handler(async ({ data }) => {
    const { loadCalendarById, getDaySlots } = await import("@/lib/booking.server");
    const calendar = await loadCalendarById(data.calendarId);
    if (!calendar) throw new Error("Agenda não encontrada");

    return await getDaySlots(calendar, data.date, data.excludeAppointmentId);
  });

export const getCalendarSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).single();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");

    const { data: calendar } = await supabase
      .from("calendars")
      .select("*")
      .eq("organization_id", profile.organization_id)
      .single();

    return calendar;
  });

export const listTodayActions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).single();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");

    const today = new Date();
    const startOfToday = new Date(today.setHours(0, 0, 0, 0)).toISOString();
    const endOfToday = new Date(today.setHours(23, 59, 59, 999)).toISOString();

    const { data: tasks, error } = await supabase
      .from("tasks")
      .select(`
        id,
        title,
        due_at,
        type,
        status,
        lead_id,
        leads (
          id,
          name
        )
      `)
      .eq("organization_id", profile.organization_id)
      .eq("status", "pending")
      .gte("due_at", startOfToday)
      .lte("due_at", endOfToday)
      .order("due_at", { ascending: true });

    if (error) throw new Error(error.message);
    return (tasks || []).map((t: any) => ({
      ...t,
      deadline_label: new Date(t.due_at).getTime() < Date.now() ? "agora" : "hoje"
    }));
  });

export const markMeetingNoShow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ appointmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: appointment } = await supabase
      .from("appointments")
      .select("id, organization_id, lead_id, starts_at")
      .eq("id", data.appointmentId)
      .single();

    if (!appointment) throw new Error("Reunião não encontrada");

    // 1. Atualizar status da reunião
    await supabase.from("appointments").update({ status: "no_show" }).eq("id", data.appointmentId);

    // 2. Registrar na timeline e atualizar lead
    const { moveLeadToStageKey } = await import("@/lib/scheduling.server");
    if (appointment.lead_id) {
      await moveLeadToStageKey(appointment.organization_id, appointment.lead_id, "no_show");

      await supabase.from("activities").insert({
        organization_id: appointment.organization_id,
        lead_id: appointment.lead_id,
        actor_id: userId,
        type: "appointment_no_show",
        title: "Lead não compareceu (No-show)",
        description: `Reunião de ${new Date(appointment.starts_at).toLocaleString('pt-BR')}`
      });

      // 3. Criar próxima ação (tarefa de recuperação)
      await supabase.from("tasks").insert({
        organization_id: appointment.organization_id,
        lead_id: appointment.lead_id,
        assigned_to: userId,
        title: "Recuperar lead (No-show)",
        type: "follow_up",
        due_at: new Date(Date.now() + 24 * 60 * 60000).toISOString(), // Amanhã
        status: "pending" as any
      });
    }

    return { ok: true };
  });

export const saveMeetingResult = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    appointmentId: z.string().uuid(),
    resultStatus: z.string(),
    notes: z.string().optional(),
    opportunityValue: z.number().optional()
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: appointment } = await supabase
      .from("appointments")
      .select("id, organization_id, lead_id, starts_at")
      .eq("id", data.appointmentId)
      .single();

    if (!appointment) throw new Error("Reunião não encontrada");

    // 1. Salvar resultado na reunião
    await supabase.from("appointments").update({
      status: "completed",
      result_status: data.resultStatus,
      result_notes: data.notes ?? null,
      opportunity_value: data.opportunityValue ?? null,
      attended_at: new Date().toISOString()
    } as any).eq("id", data.appointmentId);

    if (appointment.lead_id) {
      // 2. Registrar na timeline
      await supabase.from("activities").insert({
        organization_id: appointment.organization_id,
        lead_id: appointment.lead_id,
        actor_id: userId,
        type: "appointment_result",
        title: `Resultado da reunião: ${data.resultStatus}`,
        description: data.notes ?? null
      });

      // 3. Atualizar valor do lead se fornecido
      if (data.opportunityValue) {
        await supabase.from("leads").update({ deal_value: data.opportunityValue }).eq("id", appointment.lead_id);
      }

      // 4. Mover etapa se configurado (Ex: fechou -> ganho)
      const { moveLeadToStageKey } = await import("@/lib/scheduling.server");
      if (data.resultStatus === "fechou") {
        await moveLeadToStageKey(appointment.organization_id, appointment.lead_id, "ganho");
      } else if (data.resultStatus === "proposta_enviada") {
        await moveLeadToStageKey(appointment.organization_id, appointment.lead_id, "proposta");
      }
    }

    return { ok: true };
  });

export const updateMeetingAssignee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    appointmentId: z.string().uuid(),
    newOwnerId: z.string().uuid(),
    updateLeadOwner: z.boolean().default(false)
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: appointment } = await supabase
      .from("appointments")
      .select("id, organization_id, lead_id, owner_id")
      .eq("id", data.appointmentId)
      .single();

    if (!appointment) throw new Error("Reunião não encontrada");

    // 1. Atualizar responsável da reunião
    await supabase.from("appointments").update({ owner_id: data.newOwnerId }).eq("id", data.appointmentId);

    if (appointment.lead_id) {
      // 2. Atualizar responsável do lead se solicitado
      if (data.updateLeadOwner) {
        await supabase.from("leads").update({ owner_id: data.newOwnerId }).eq("id", appointment.lead_id);
      }

      // 3. Registrar na timeline
      await supabase.from("activities").insert({
        organization_id: appointment.organization_id,
        lead_id: appointment.lead_id,
        actor_id: userId,
        type: "owner_changed",
        title: "Responsável alterado",
        description: `Alterado pela Agenda`
      });

      // 4. Atualizar tarefas pendentes
      await supabase.from("tasks").update({ assigned_to: data.newOwnerId }).eq("lead_id", appointment.lead_id).eq("status", "pending" as any);
    }

    return { ok: true };
  });

export const getAgendaStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).single();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");

    const today = new Date();
    const startOfToday = new Date(today.setHours(0, 0, 0, 0)).toISOString();
    const endOfToday = new Date(today.setHours(23, 59, 59, 999)).toISOString();

    const { data: appointments } = await supabase
      .from("appointments")
      .select("id, status, starts_at")
      .eq("organization_id", profile.organization_id)
      .gte("starts_at", startOfToday)
      .lte("starts_at", endOfToday);

    const stats = {
      total: (appointments || []).length,
      confirmed: (appointments || []).filter((a: any) => a.status === "confirmed").length,
      pending: (appointments || []).filter((a: any) => a.status === "scheduled").length,
      noShow: (appointments || []).filter((a: any) => a.status === "no_show").length,
      cancelled: (appointments || []).filter((a: any) => a.status === "cancelled").length,
      nextMeeting: (appointments || [])
        .filter((a: any) => new Date(a.starts_at) > new Date() && (a.status === "scheduled" || a.status === "confirmed"))
        .sort((a: any, b: any) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())[0]?.starts_at || null,
    };

    return stats;
  });

export const getUpcomingMeetingsSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).single();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");

    const days = 5;
    const today = new Date();
    const results = [];

    for (let i = 0; i < days; i++) {
      const currentDay = addDays(today, i);
      const start = new Date(currentDay.setHours(0, 0, 0, 0)).toISOString();
      const end = new Date(currentDay.setHours(23, 59, 59, 999)).toISOString();

      const { count } = await supabase
        .from("appointments")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", profile.organization_id)
        .gte("starts_at", start)
        .lte("starts_at", end);

      results.push({
        date: start,
        label: i === 0 ? "Hoje" : i === 1 ? "Amanhã" : format(currentDay, "EEEE", { locale: ptBR }),
        count: count || 0,
      });
    }

    return results;
  });

import { addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";

