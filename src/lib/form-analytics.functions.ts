import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const trackSchema = z.object({
  formId: z.string().uuid(),
  sessionId: z.string().min(6).max(80),
  events: z
    .array(
      z.object({
        name: z.enum(["FormView", "FormStart", "FormStepView", "FormStepComplete", "CTA_Click"]),
        stepId: z.string().max(80).nullable().optional(),
        stepNumber: z.number().int().nullable().optional(),
        stepName: z.string().max(200).nullable().optional(),
        occurredAt: z.string().max(40).optional(),
      }),
    )
    .max(20),
  tracking: z.record(z.string().max(500)).default({}),
});

/** Recebe os eventos anônimos do formulário público (sem autenticação, sem PII). */
export const trackFormEvents = createServerFn({ method: "POST" })
  .inputValidator((input) => trackSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recordFormEvents } = await import("@/lib/form-analytics.server");

    const { data: form } = await supabaseAdmin
      .from("quizzes")
      .select("id, name, organization_id, segment, status")
      .eq("id", data.formId)
      .maybeSingle();
    if (!form || form.status !== "published") return { ok: false };

    const t = data.tracking;
    await recordFormEvents(
      data.events.map((e) => ({
        organization_id: form.organization_id as string,
        form_id: form.id as string,
        session_id: data.sessionId,
        event_name: e.name,
        form_name: form.name as string,
        step_id: e.stepId ?? null,
        step_number: e.stepNumber ?? null,
        step_name: e.stepName ?? null,
        segment: (form as any).segment ?? null,
        utm_source: t["utm_source"] ?? null,
        utm_medium: t["utm_medium"] ?? null,
        utm_campaign: t["utm_campaign"] ?? null,
        utm_content: t["utm_content"] ?? null,
        utm_term: t["utm_term"] ?? null,
        fbclid: t["fbclid"] ?? null,
        landing_page: t["landing_page"] ?? null,
        referrer: t["referrer"] ?? null,
        occurred_at: e.occurredAt ?? new Date().toISOString(),
      })),
    );
    return { ok: true };
  });

export const getFormAnalyticsReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ formId: z.string().uuid(), from: z.string(), to: z.string(), compare: z.boolean().default(false) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { getFormAnalytics } = await import("@/lib/form-analytics.server");
    return getFormAnalytics({ supabase: context.supabase, orgId: "", formId: data.formId, from: data.from, to: data.to, compare: data.compare });
  });

export const listFormLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        formId: z.string().uuid(),
        from: z.string().optional(),
        to: z.string().optional(),
        search: z.string().optional(),
        segment: z.string().optional(),
        source: z.string().optional(),
        medium: z.string().optional(),
        campaign: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    let query = context.supabase
      .from("leads")
      .select(
        "id, name, email, whatsapp, status, segment, created_at, utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, stage_id",
      )
      .eq("quiz_id", data.formId)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (data.from) query = query.gte("created_at", data.from);
    if (data.to) query = query.lte("created_at", data.to);
    if (data.segment) query = query.eq("segment", data.segment);
    if (data.source) query = query.eq("utm_source", data.source);
    if (data.medium) query = query.eq("utm_medium", data.medium);
    if (data.campaign) query = query.eq("utm_campaign", data.campaign);
    if (data.status) query = query.eq("status", data.status);
    if (data.search) {
      const s = `%${data.search}%`;
      query = query.or(`name.ilike.${s},email.ilike.${s},whatsapp.ilike.${s}`);
    }
    const { data: leads, error } = await query;
    if (error) throw new Error(error.message);
    return leads ?? [];
  });

/** Dados completos de um lead do formulário: respostas, origem e jornada de eventos. */
export const getFormLeadDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: lead } = await supabase
      .from("leads")
      .select(
        "id, name, company, email, whatsapp, instagram, status, segment, score, classification, created_at, session_id, landing_page, referrer, utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, first_touch_utm_source, first_touch_utm_medium, first_touch_utm_campaign, first_touch_utm_content, first_touch_utm_term",
      )
      .eq("id", data.leadId)
      .maybeSingle();
    if (!lead) throw new Error("Lead não encontrado");

    const [{ data: submissions }, { data: byLead }] = await Promise.all([
      supabase
        .from("quiz_submissions")
        .select("id, answers, score, classification, created_at")
        .eq("lead_id", data.leadId)
        .order("created_at", { ascending: false }),
      supabase
        .from("form_analytics_events")
        .select("event_name, step_number, step_name, occurred_at, session_id")
        .eq("lead_id", data.leadId)
        .order("occurred_at"),
    ]);

    let journey = byLead ?? [];
    if (lead.session_id) {
      const { data: bySession } = await supabase
        .from("form_analytics_events")
        .select("event_name, step_number, step_name, occurred_at, session_id")
        .eq("session_id", lead.session_id)
        .order("occurred_at");
      const seen = new Set(journey.map((e: any) => `${e.event_name}|${e.step_number}|${e.occurred_at}`));
      journey = [...journey, ...(bySession ?? []).filter((e: any) => !seen.has(`${e.event_name}|${e.step_number}|${e.occurred_at}`))].sort(
        (a: any, b: any) => a.occurred_at.localeCompare(b.occurred_at),
      );
    }

    return { lead, submissions: submissions ?? [], journey };
  });

/**
 * Exclui leads definitivamente. Os eventos anônimos de analytics são preservados
 * (apenas o vínculo com o lead é removido), mantendo o histórico do funil intacto.
 */
export const deleteLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()).min(1).max(500) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    const orgId = profile?.organization_id;
    if (!orgId) throw new Error("Organização não encontrada");
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem excluir leads");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("form_analytics_events").update({ lead_id: null }).in("lead_id", data.ids);
    await supabaseAdmin.from("quiz_submissions").update({ lead_id: null }).in("lead_id", data.ids);
    for (const table of ["activities", "tasks", "appointments", "proposals", "conversions", "notifications", "events"]) {
      await supabaseAdmin.from(table as never).delete().in("lead_id", data.ids).eq("organization_id", orgId);
    }
    await supabaseAdmin.from("whatsapp_messages").update({ lead_id: null }).in("lead_id", data.ids);
    await supabaseAdmin.from("whatsapp_conversations").update({ lead_id: null }).in("lead_id", data.ids);
    await supabaseAdmin.from("whatsapp_contacts").update({ lead_id: null }).in("lead_id", data.ids);

    const { error } = await supabaseAdmin.from("leads").delete().in("id", data.ids).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true, deleted: data.ids.length };
  });
