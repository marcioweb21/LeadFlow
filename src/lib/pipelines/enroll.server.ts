import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { moveLeadToStageId } from "./move.server";

/** Busca leads da organização para adicionar manualmente a um funil. */
export async function searchLeadsForPipeline(orgId: string, search: string) {
  let query = supabaseAdmin
    .from("leads")
    .select("id, name, company, whatsapp, email, stage_id, pipeline_id, pipelines(name), pipeline_stages(name)")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(20);

  const term = search.trim();
  if (term) {
    const s = `%${term}%`;
    query = query.or(`name.ilike.${s},company.ilike.${s},email.ilike.${s},whatsapp.ilike.${s}`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((l: any) => ({
    id: l.id as string,
    name: l.name as string,
    company: (l.company ?? null) as string | null,
    whatsapp: (l.whatsapp ?? null) as string | null,
    email: (l.email ?? null) as string | null,
    pipelineName: (l.pipelines?.name ?? null) as string | null,
    stageName: (l.pipeline_stages?.name ?? null) as string | null,
  }));
}

/**
 * Adiciona um contato (existente ou novo, para teste) diretamente numa etapa de
 * qualquer funil — a automação da etapa é disparada na sequência.
 */
export async function enrollLeadInStage(
  orgId: string,
  input: {
    leadId?: string | null | undefined;
    stageId: string;
    name?: string | null | undefined;
    whatsapp?: string | null | undefined;
    email?: string | null | undefined;
  },
  actorId: string,
) {
  let leadId = input.leadId ?? null;

  if (!leadId) {
    const name = (input.name ?? "").trim();
    if (!name) throw new Error("Informe o nome do contato");
    const { data, error } = await supabaseAdmin
      .from("leads")
      .insert({
        organization_id: orgId,
        name,
        whatsapp: input.whatsapp?.trim() || null,
        email: input.email?.trim() || null,
        source: "manual",
        owner_id: actorId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    leadId = data.id as string;
  }

  await moveLeadToStageId(orgId, leadId, input.stageId, {
    actorId,
    reason: input.leadId ? "Adicionado ao funil manualmente" : "Contato criado direto no funil",
  });
  return { ok: true, leadId };
}
