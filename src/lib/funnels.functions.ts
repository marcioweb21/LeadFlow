import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { orgIdOf } from "@/lib/pipelines/helpers";
import { compileFunnelGraph, type FunnelMessage } from "@/lib/automation/funnel";

const delaySchema = z.object({
  days: z.number().min(0).default(0),
  hours: z.number().min(0).default(0),
  minutes: z.number().min(0).default(0),
  seconds: z.number().min(0).default(0),
});

const messageSchema = z.object({
  id: z.string(),
  name: z.string().default("Mensagem"),
  channel: z.literal("whatsapp").default("whatsapp"),
  type: z.enum(["text", "image", "audio", "video", "document"]).default("text"),
  text: z.string().default(""),
  mediaUrl: z.string().nullable().optional(),
  active: z.boolean().default(true),
  timing: z.enum(["after_previous", "before_meeting"]).default("after_previous"),
  delay: delaySchema.default({ days: 0, hours: 0, minutes: 0, seconds: 0 }),
  beforeMinutes: z.number().optional(),
});

const rulesSchema = z.object({
  onReply: z.object({
    enabled: z.boolean().default(true),
    action: z.enum(["stop", "pause", "continue"]).default("stop"),
    moveStageId: z.string().nullable().optional(),
    assignOwnerId: z.string().nullable().optional(),
    createTask: z.boolean().default(false),
    taskTitle: z.string().optional(),
    startFlowId: z.string().nullable().optional(),
  }),
});

/* ---------------- Funis de mensagens ---------------- */

export const listFunnels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const [{ data: funnels }, { data: triggers }, { data: runs }] = await Promise.all([
      context.supabase.from("automation_flows").select("*").eq("organization_id", orgId).eq("kind", "funnel").order("created_at"),
      context.supabase.from("automation_triggers").select("*").eq("organization_id", orgId),
      context.supabase.from("automation_runs").select("flow_id, status").eq("organization_id", orgId),
    ]);
    return (funnels ?? []).map((f: any) => ({
      ...f,
      messages: (f.messages ?? []) as FunnelMessage[],
      triggers: (triggers ?? []).filter((t: any) => t.flow_id === f.id),
      activeLeads: (runs ?? []).filter((r: any) => r.flow_id === f.id && r.status === "active").length,
    }));
  });

export const saveFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2, "Informe um nome"),
        description: z.string().nullable().optional(),
        isActive: z.boolean().default(true),
        messages: z.array(messageSchema).default([]),
        rules: rulesSchema.optional(),
        businessHours: z
          .object({ enabled: z.boolean(), start: z.string(), end: z.string(), days: z.array(z.number()) })
          .default({ enabled: false, start: "08:00", end: "18:00", days: [1, 2, 3, 4, 5] }),
        allowReentry: z.boolean().default(false),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const rules = data.rules ?? {
      onReply: { enabled: true, action: "stop" as const, createTask: false, taskTitle: "Assumir atendimento" },
    };
    const payload = {
      organization_id: orgId,
      kind: "funnel",
      name: data.name,
      description: data.description ?? null,
      trigger_type: "manual",
      trigger_config: {} as never,
      graph: compileFunnelGraph(data.messages as FunnelMessage[]) as never,
      messages: data.messages as never,
      rules: rules as never,
      business_hours: data.businessHours as never,
      stop_on_reply: rules.onReply.enabled && rules.onReply.action !== "continue",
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

export const setFunnelActive = createServerFn({ method: "POST" })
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

export const deleteFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase.from("automation_flows").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const duplicateFunnel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data: source } = await context.supabase
      .from("automation_flows")
      .select("*")
      .eq("id", data.id)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (!source) throw new Error("Funil não encontrado");
    const { id: _id, created_at: _c, updated_at: _u, ...rest } = source as any;
    const { data: created, error } = await context.supabase
      .from("automation_flows")
      .insert({ ...rest, name: `${source.name} (cópia)`, is_active: false })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

/* ---------------- Gatilhos ---------------- */

export const listTriggers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("automation_triggers")
      .select("*, automation_flows(name, is_active), pipelines(name), pipeline_stages(name)")
      .eq("organization_id", orgId)
      .order("created_at");
    return data ?? [];
  });

export const saveTrigger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        flowId: z.string().uuid(),
        name: z.string().min(2).default("Gatilho"),
        event: z.string().default("stage_entered"),
        pipelineId: z.string().uuid().nullable().optional(),
        stageId: z.string().uuid().nullable().optional(),
        delaySeconds: z.number().min(0).default(0),
        isActive: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const payload = {
      organization_id: orgId,
      flow_id: data.flowId,
      name: data.name,
      event: data.event,
      pipeline_id: data.pipelineId ?? null,
      stage_id: data.event === "stage_entered" || data.event === "stage_left" ? (data.stageId ?? null) : null,
      delay_seconds: data.delaySeconds,
      is_active: data.isActive,
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await context.supabase.from("automation_triggers").update(payload).eq("id", data.id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase.from("automation_triggers").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return created;
  });

export const setTriggerActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), isActive: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("automation_triggers")
      .update({ is_active: data.isActive })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTrigger = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { error } = await context.supabase.from("automation_triggers").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Teste manual ---------------- */

export const startFunnelForLead = createServerFn({ method: "POST" })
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
    if (!flow) throw new Error("Funil não encontrado");
    const { enrollLead } = await import("@/lib/automation/engine.server");
    await enrollLead(flow as never, data.leadId, null, `manual:${Date.now()}`);
    return { ok: true };
  });
