import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { compileStageGraph, DEFAULT_STAGE_AUTOMATION, type StageAutomation } from "./stage-flow";

function slugKey(name: string) {
  return (
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 40) || `etapa_${Math.random().toString(36).slice(2, 6)}`
  );
}

/* ------------------------------- leitura ------------------------------- */

export async function fetchPipelines(orgId: string) {
  const [{ data: pipelines }, { data: stages }, { data: flows }, { data: leads }] = await Promise.all([
    supabaseAdmin.from("pipelines").select("*").eq("organization_id", orgId).order("position").order("created_at"),
    supabaseAdmin.from("pipeline_stages").select("*").eq("organization_id", orgId).order("position"),
    supabaseAdmin
      .from("automation_flows")
      .select("id, stage_id, pipeline_id, is_active, config, name")
      .eq("organization_id", orgId)
      .eq("scope", "stage"),
    supabaseAdmin
      .from("leads")
      .select("id, name, company, whatsapp, stage_id, pipeline_id, owner_id, next_action_at, takeover_by, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(1500),
  ]);

  const runs = await supabaseAdmin
    .from("automation_runs")
    .select("id, lead_id, flow_id, status")
    .eq("organization_id", orgId)
    .in("status", ["active", "paused"]);

  const flowByStage = new Map((flows ?? []).map((f) => [f.stage_id as string, f]));

  return {
    pipelines: (pipelines ?? []).map((p) => ({
      ...p,
      stages: (stages ?? [])
        .filter((s) => s.pipeline_id === p.id)
        .map((s) => {
          const flow = flowByStage.get(s.id);
          return {
            ...s,
            automation: ((flow?.config as any) ?? DEFAULT_STAGE_AUTOMATION) as StageAutomation,
            automationFlowId: flow?.id ?? null,
            automationActive: flow?.is_active ?? false,
            leads: (leads ?? []).filter((l) => l.stage_id === s.id),
          };
        }),
    })),
    runs: runs.data ?? [],
  };
}

/* ------------------------------- funis --------------------------------- */

export async function savePipeline(
  orgId: string,
  input: { id?: string | null | undefined; name: string; description?: string | null | undefined; isActive: boolean; entryRules: string[] },
) {
  const patch = {
    name: input.name,
    description: input.description ?? null,
    is_active: input.isActive,
    entry_rules: input.entryRules as never,
  };
  if (input.id) {
    const { error } = await supabaseAdmin.from("pipelines").update(patch).eq("id", input.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { id: input.id };
  }
  const { count } = await supabaseAdmin
    .from("pipelines")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);
  const { data, error } = await supabaseAdmin
    .from("pipelines")
    .insert({ ...patch, organization_id: orgId, position: count ?? 0 })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function deletePipeline(orgId: string, pipelineId: string) {
  const { data: pipeline } = await supabaseAdmin
    .from("pipelines")
    .select("is_default")
    .eq("id", pipelineId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (pipeline?.is_default) throw new Error("O funil padrão não pode ser excluído");
  const { count } = await supabaseAdmin
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("pipeline_id", pipelineId);
  if ((count ?? 0) > 0) throw new Error("Existem leads neste funil. Mova os leads antes de excluir.");
  const { error } = await supabaseAdmin.from("pipelines").delete().eq("id", pipelineId).eq("organization_id", orgId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

export async function duplicatePipeline(orgId: string, pipelineId: string) {
  const { data: source } = await supabaseAdmin
    .from("pipelines")
    .select("*")
    .eq("id", pipelineId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!source) throw new Error("Funil não encontrado");

  const { id: newId } = await savePipeline(orgId, {
    name: `${source.name} (cópia)`,
    description: source.description,
    isActive: false,
    entryRules: (source.entry_rules as string[] | null) ?? [],
  });

  const { data: stages } = await supabaseAdmin
    .from("pipeline_stages")
    .select("*")
    .eq("pipeline_id", pipelineId)
    .order("position");
  const { data: flows } = await supabaseAdmin
    .from("automation_flows")
    .select("*")
    .eq("organization_id", orgId)
    .eq("scope", "stage")
    .eq("pipeline_id", pipelineId);

  const idMap = new Map<string, string>();
  for (const stage of stages ?? []) {
    const { data: created, error } = await supabaseAdmin
      .from("pipeline_stages")
      .insert({
        organization_id: orgId,
        pipeline_id: newId,
        name: stage.name,
        key: slugKey(`${stage.key}_${Math.random().toString(36).slice(2, 5)}`),
        color: stage.color,
        position: stage.position,
        description: stage.description,
        stage_type: stage.stage_type,
        is_active: stage.is_active,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    idMap.set(stage.id, created.id);
  }

  for (const flow of flows ?? []) {
    const targetStage = idMap.get(flow.stage_id as string);
    if (!targetStage) continue;
    const doc = remapStageIds((flow.config as any) ?? DEFAULT_STAGE_AUTOMATION, idMap);
    await persistStageAutomation(orgId, newId, targetStage, doc, flow.is_active);
  }

  return { id: newId };
}

function remapStageIds(doc: StageAutomation, map: Map<string, string>): StageAutomation {
  const fix = (id?: string | null) => (id && map.get(id)) || id || null;
  return {
    ...doc,
    steps: (doc.steps ?? []).map((s) => (s.type === "move" ? { ...s, stageId: fix(s.stageId) ?? "" } : s)),
    onReply: { ...doc.onReply, stageId: fix(doc.onReply?.stageId) },
    onComplete: { ...doc.onComplete, stageId: fix(doc.onComplete?.stageId) },
  };
}

/* ------------------------------- etapas -------------------------------- */

export async function saveStage(
  orgId: string,
  input: {
    id?: string | null | undefined;
    pipelineId: string;
    name: string;
    description?: string | null | undefined;
    color: string;
    isActive: boolean;
  },
) {
  const patch = {
    name: input.name,
    description: input.description ?? null,
    color: input.color,
    is_active: input.isActive,
  };
  if (input.id) {
    const { error } = await supabaseAdmin.from("pipeline_stages").update(patch).eq("id", input.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { id: input.id };
  }
  const { count } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id", { count: "exact", head: true })
    .eq("pipeline_id", input.pipelineId);
  const { data, error } = await supabaseAdmin
    .from("pipeline_stages")
    .insert({
      ...patch,
      organization_id: orgId,
      pipeline_id: input.pipelineId,
      key: slugKey(input.name),
      position: count ?? 0,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}

export async function duplicateStage(orgId: string, stageId: string) {
  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("*")
    .eq("id", stageId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!stage) throw new Error("Etapa não encontrada");
  const { data: created, error } = await supabaseAdmin
    .from("pipeline_stages")
    .insert({
      organization_id: orgId,
      pipeline_id: stage.pipeline_id,
      name: `${stage.name} (cópia)`,
      key: slugKey(`${stage.key}_${Math.random().toString(36).slice(2, 5)}`),
      color: stage.color,
      description: stage.description,
      stage_type: stage.stage_type,
      is_active: stage.is_active,
      position: stage.position + 1,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  const { data: flow } = await supabaseAdmin
    .from("automation_flows")
    .select("config, is_active")
    .eq("stage_id", stageId)
    .eq("scope", "stage")
    .maybeSingle();
  if (flow) {
    await persistStageAutomation(orgId, stage.pipeline_id, created.id, (flow.config as any) ?? DEFAULT_STAGE_AUTOMATION, false);
  }
  return { id: created.id };
}

export async function deleteStage(orgId: string, stageId: string) {
  const { count } = await supabaseAdmin
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("stage_id", stageId);
  if ((count ?? 0) > 0) throw new Error("Existem leads nesta etapa. Mova os leads antes de excluir.");
  const { error } = await supabaseAdmin.from("pipeline_stages").delete().eq("id", stageId).eq("organization_id", orgId);
  if (error) throw new Error(error.message);
  return { ok: true };
}

export async function reorderStages(orgId: string, ids: string[]) {
  await Promise.all(
    ids.map((id, index) =>
      supabaseAdmin.from("pipeline_stages").update({ position: index }).eq("id", id).eq("organization_id", orgId),
    ),
  );
  return { ok: true };
}

/* --------------------------- automação da etapa ------------------------ */

export async function persistStageAutomation(
  orgId: string,
  pipelineId: string,
  stageId: string,
  doc: StageAutomation,
  isActive: boolean,
) {
  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id, name, position, pipeline_id")
    .eq("id", stageId)
    .eq("organization_id", orgId)
    .maybeSingle();
  if (!stage) throw new Error("Etapa não encontrada");

  const { data: siblings } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id, position")
    .eq("pipeline_id", stage.pipeline_id)
    .order("position");
  const index = (siblings ?? []).findIndex((s) => s.id === stageId);
  const nextStageId = (siblings ?? [])[index + 1]?.id ?? null;

  const graph = compileStageGraph(doc, nextStageId);

  const { data: existing } = await supabaseAdmin
    .from("automation_flows")
    .select("id")
    .eq("stage_id", stageId)
    .eq("scope", "stage")
    .maybeSingle();

  const payload = {
    organization_id: orgId,
    scope: "stage",
    pipeline_id: pipelineId,
    stage_id: stageId,
    name: `Etapa: ${stage.name}`,
    trigger_type: "stage_entered",
    trigger_config: { stageId } as never,
    graph: graph as never,
    config: doc as never,
    is_active: isActive && doc.enabled,
    stop_on_reply: doc.onReply?.type === "stop",
    allow_reentry: true,
  };

  if (existing) {
    const { error } = await supabaseAdmin.from("automation_flows").update(payload).eq("id", existing.id);
    if (error) throw new Error(error.message);
    return { id: existing.id };
  }
  const { data, error } = await supabaseAdmin.from("automation_flows").insert(payload).select("id").single();
  if (error) throw new Error(error.message);
  return { id: data.id };
}
