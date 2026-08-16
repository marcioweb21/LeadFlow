import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

const nodeSchema = z.object({
  id: z.string(),
  type: z.string(),
  label: z.string().optional(),
  next: z.string().nullable().optional(),
  minutes: z.number().optional(),
  beforeMinutes: z.number().optional(),
  text: z.string().optional(),
  field: z.string().optional(),
  op: z.string().optional(),
  value: z.string().optional(),
  onTrue: z.string().nullable().optional(),
  onFalse: z.string().nullable().optional(),
  stageKey: z.string().optional(),
  stageId: z.string().optional(),
  ownerId: z.string().nullable().optional(),
  taskTitle: z.string().optional(),
  taskType: z.string().optional(),
  dueInMinutes: z.number().optional(),
  fieldKey: z.string().optional(),
  fieldValue: z.string().optional(),
});

/* ---------------- Fluxos ---------------- */

export const listFlows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data: flows } = await context.supabase
      .from("automation_flows")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at");
    const { data: runs } = await context.supabase
      .from("automation_runs")
      .select("flow_id, status")
      .eq("organization_id", orgId);
    return (flows ?? []).map((f: any) => ({
      ...f,
      activeRuns: (runs ?? []).filter((r: any) => r.flow_id === f.id && r.status === "active").length,
      totalRuns: (runs ?? []).filter((r: any) => r.flow_id === f.id).length,
    }));
  });

export const saveFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        triggerType: z.string().default("manual"),
        triggerConfig: z.record(z.any()).default({}),
        graph: z.object({ nodes: z.array(nodeSchema).default([]), startId: z.string().nullable().optional() }),
        businessHours: z
          .object({ enabled: z.boolean(), start: z.string(), end: z.string(), days: z.array(z.number()) })
          .default({ enabled: false, start: "08:00", end: "18:00", days: [1, 2, 3, 4, 5] }),
        stopOnReply: z.boolean().default(true),
        allowReentry: z.boolean().default(false),
        isActive: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const payload = {
      organization_id: orgId,
      name: data.name,
      description: data.description ?? null,
      trigger_type: data.triggerType,
      trigger_config: data.triggerConfig as never,
      graph: { nodes: data.graph.nodes, startId: data.graph.startId ?? data.graph.nodes[0]?.id ?? null } as never,
      business_hours: data.businessHours as never,
      stop_on_reply: data.stopOnReply,
      allow_reentry: data.allowReentry,
      is_active: data.isActive,
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await context.supabase.from("automation_flows").update(payload).eq("id", data.id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase.from("automation_flows").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return created;
  });

export const setFlowActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), isActive: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("automation_flows")
      .update({ is_active: data.isActive })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase.from("automation_flows").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Execuções ---------------- */

export const listRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ status: z.string().optional(), flowId: z.string().uuid().optional(), leadId: z.string().uuid().optional() }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    let query = context.supabase
      .from("automation_runs")
      .select("*, automation_flows(name), leads(name, company)")
      .eq("organization_id", orgId)
      .order("updated_at", { ascending: false })
      .limit(200);
    if (data.status) query = query.eq("status", data.status);
    if (data.flowId) query = query.eq("flow_id", data.flowId);
    if (data.leadId) query = query.eq("lead_id", data.leadId);
    const { data: rows } = await query;
    return rows ?? [];
  });

export const listAutomationLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ runId: z.string().uuid().optional(), limit: z.number().default(120) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    let query = context.supabase
      .from("automation_logs")
      .select("*, automation_flows(name), leads(name)")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (data.runId) query = query.eq("run_id", data.runId);
    const { data: rows } = await query;
    return rows ?? [];
  });

export const listQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("automation_jobs")
      .select("*, automation_flows(name), leads(name)")
      .eq("organization_id", orgId)
      .in("status", ["pending", "paused", "failed"])
      .order("scheduled_at")
      .limit(150);
    return data ?? [];
  });

/* ---------------- Controles manuais ---------------- */

export const pauseLeadAutomations = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid(), takeover: z.boolean().default(true) }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { pauseRunsForLead } = await import("@/lib/automation/engine.server");
    await pauseRunsForLead(orgId, data.leadId, "sdr_takeover", context.userId);
    if (data.takeover) {
      await context.supabase
        .from("leads")
        .update({ takeover_by: context.userId, takeover_at: new Date().toISOString() })
        .eq("id", data.leadId)
        .eq("organization_id", orgId);
    }
    return { ok: true };
  });

export const resumeAutomationRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ runId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { resumeRun } = await import("@/lib/automation/engine.server");
    return resumeRun(orgId, data.runId);
  });

export const cancelAutomationRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ runId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { cancelRun } = await import("@/lib/automation/engine.server");
    return cancelRun(orgId, data.runId, context.userId);
  });

export const enrollLeadInFlow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ flowId: z.string().uuid(), leadId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data: flow } = await context.supabase
      .from("automation_flows")
      .select("*")
      .eq("id", data.flowId)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!flow) throw new Error("Fluxo não encontrado");
    const { enrollLead } = await import("@/lib/automation/engine.server");
    await enrollLead(flow as never, data.leadId, null, `manual_${Date.now()}`);
    return { ok: true };
  });

export const runAutomationTick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await orgIdOf(context.supabase, context.userId);
    const { processDueJobs } = await import("@/lib/automation/engine.server");
    return processDueJobs(30);
  });
