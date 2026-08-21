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
