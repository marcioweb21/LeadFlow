import { supabaseAdmin } from "@/integrations/supabase/client.server";

/**
 * Move um lead para uma etapa específica (identificada por id), ajustando o
 * funil do lead e disparando a automação da nova etapa.
 */
export async function moveLeadToStageId(
  orgId: string,
  leadId: string,
  stageId: string,
  opts: { actorId?: string | null; reason?: string | null } = {},
) {
  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id, name, key, pipeline_id, is_active")
    .eq("id", stageId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!stage) throw new Error("Etapa inválida");

  const { data: before } = await supabaseAdmin
    .from("leads")
    .select("stage_id, pipeline_stages(name)")
    .eq("id", leadId)
    .maybeSingle();
  if (before?.stage_id === stage.id) return { ok: true, unchanged: true };

  const { error } = await supabaseAdmin
    .from("leads")
    .update({ stage_id: stage.id, pipeline_id: stage.pipeline_id } as never)
    .eq("id", leadId)
    .eq("organization_id", orgId);
  if (error) throw new Error(error.message);

  await supabaseAdmin.from("activities").insert({
    organization_id: orgId,
    lead_id: leadId,
    actor_id: opts.actorId ?? null,
    type: "stage_changed",
    title: `${(before as any)?.pipeline_stages?.name ?? "Sem etapa"} → ${stage.name}`,
    description: opts.reason ?? null,
  });

  const { triggerAutomation } = await import("@/lib/automation/engine.server");
  await triggerAutomation(orgId, "stage_entered", { leadId, stageId: stage.id, stageKey: stage.key });

  return { ok: true };
}
