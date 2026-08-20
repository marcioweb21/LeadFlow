import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

/**
 * Configuração de eventos de conversão Meta de uma pipeline.
 * Na primeira abertura, semeia os padrões (Lead, QualifiedLead, Schedule, Purchase)
 * nas etapas correspondentes — sempre editáveis pelo usuário.
 */
export const listPipelineMetaEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ pipelineId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);

    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, key, name, position")
      .eq("pipeline_id", data.pipelineId)
      .order("position");

    let { data: configs } = await supabase
      .from("pipeline_meta_events")
      .select("id, stage_id, event_name, is_active, value_mode, fixed_value, currency")
      .eq("pipeline_id", data.pipelineId);

    if ((configs ?? []).length === 0 && (stages ?? []).length > 0) {
      const { DEFAULT_STAGE_EVENTS } = await import("@/lib/meta-events");
      const rows = DEFAULT_STAGE_EVENTS.flatMap((def) => {
        const stage = (stages ?? []).find((s: any) => def.stageKeys.includes(s.key));
        if (!stage) return [];
        return [
          {
            organization_id: orgId,
            pipeline_id: data.pipelineId,
            stage_id: stage.id,
            event_name: def.event,
            is_active: true,
            value_mode: def.valueMode,
            currency: "BRL",
          },
        ];
      });
      if (rows.length) {
        await supabase.from("pipeline_meta_events").insert(rows as never);
        const refreshed = await supabase
          .from("pipeline_meta_events")
          .select("id, stage_id, event_name, is_active, value_mode, fixed_value, currency")
          .eq("pipeline_id", data.pipelineId);
        configs = refreshed.data;
      }
    }

    return { stages: stages ?? [], configs: configs ?? [] };
  });

export const savePipelineMetaEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        pipelineId: z.string().uuid(),
        stageId: z.string().uuid(),
        eventName: z.string().min(1).max(60),
        isActive: z.boolean().default(true),
        valueMode: z.enum(["none", "deal", "fixed"]).default("none"),
        fixedValue: z.number().nullable().optional(),
        currency: z.string().min(3).max(3).default("BRL"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const payload = {
      organization_id: orgId,
      pipeline_id: data.pipelineId,
      stage_id: data.stageId,
      event_name: data.eventName,
      is_active: data.isActive,
      value_mode: data.valueMode,
      fixed_value: data.valueMode === "fixed" ? (data.fixedValue ?? null) : null,
      currency: data.currency,
    };
    if (data.id) {
      const { error } = await supabase.from("pipeline_meta_events").update(payload as never).eq("id", data.id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("pipeline_meta_events").insert(payload as never);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const deletePipelineMetaEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("pipeline_meta_events").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
