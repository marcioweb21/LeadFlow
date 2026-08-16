import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { orgIdOf } from "@/lib/pipelines/helpers";

const stageAutomationSchema = z.object({
  enabled: z.boolean(),
  steps: z.array(z.any()),
  onReply: z.any(),
  onComplete: z.any(),
});

export const listPipelines = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { fetchPipelines } = await import("@/lib/pipelines/admin.server");
    return fetchPipelines(orgId);
  });

export const savePipeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().nullable().optional(),
        name: z.string().min(2),
        description: z.string().nullable().optional(),
        isActive: z.boolean().default(true),
        entryRules: z.array(z.string()).default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.savePipeline(orgId, data);
  });

export const deletePipeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.deletePipeline(orgId, data.id);
  });

export const duplicatePipeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.duplicatePipeline(orgId, data.id);
  });

export const saveStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().nullable().optional(),
        pipelineId: z.string().uuid(),
        name: z.string().min(1),
        description: z.string().nullable().optional(),
        color: z.string().default("slate"),
        isActive: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.saveStage(orgId, data);
  });

export const duplicateStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.duplicateStage(orgId, data.id);
  });

export const deleteStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.deleteStage(orgId, data.id);
  });

export const reorderStages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()) }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.reorderStages(orgId, data.ids);
  });

export const saveStageAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        stageId: z.string().uuid(),
        isActive: z.boolean().default(false),
        doc: stageAutomationSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/admin.server");
    return mod.persistStageAutomation(orgId, data.pipelineId, data.stageId, data.doc as never, data.isActive);
  });

/** Busca contatos para adicionar manualmente a um funil. */
export const searchPipelineLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ search: z.string().default("") }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { searchLeadsForPipeline } = await import("@/lib/pipelines/enroll.server");
    return searchLeadsForPipeline(orgId, data.search);
  });

/** Adiciona um contato (existente ou novo) numa etapa de qualquer funil. */
export const addLeadToStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        leadId: z.string().uuid().nullable().optional(),
        stageId: z.string().uuid(),
        name: z.string().nullable().optional(),
        whatsapp: z.string().nullable().optional(),
        email: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { enrollLeadInStage } = await import("@/lib/pipelines/enroll.server");
    return enrollLeadInStage(orgId, data, context.userId);
  });

/** Move um lead entre etapas do funil de follow-up (dispara a automação da nova etapa). */
export const movePipelineLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ leadId: z.string().uuid(), stageId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const { moveLeadToStageId } = await import("@/lib/pipelines/move.server");
    return moveLeadToStageId(orgId, data.leadId, data.stageId, {
      actorId: context.userId,
      reason: "Movido manualmente no funil",
    });
  });


/** Pausa / retoma / encerra as automações do lead dentro do funil. */
export const controlLeadAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ leadId: z.string().uuid(), action: z.enum(["pause", "resume", "cancel", "restart"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    const mod = await import("@/lib/pipelines/control.server");
    return mod.controlLeadRuns(orgId, data.leadId, data.action, context.userId);
  });
