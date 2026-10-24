import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pipelineTemplateFor } from "@/lib/workspace-type";

/**
 * Primeiro acesso da experiência Business: segmento do negócio e, opcionalmente,
 * um pipeline sugerido. A escolha apenas sugere configuração — nada é obrigatório
 * e todas as etapas continuam editáveis depois.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

function slug(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

const STAGE_COLORS = ["#6366f1", "#0ea5e9", "#14b8a6", "#f59e0b", "#22c55e", "#ec4899", "#64748b"];

export const completeBusinessOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ segment: z.string().min(1), applyTemplate: z.boolean().default(false) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    const org = profile?.organization_id as string | undefined;
    if (!org) throw new Error("Workspace não encontrado.");

    // RLS only lets owners/admins update the workspace. A blocked update matches
    // zero rows without an error, so read the affected rows back and fail loudly
    // instead of reporting a success that did not happen.
    const { data: updated, error } = await supabase
      .from("organizations")
      .update({ segment: data.segment, onboarding_completed_at: new Date().toISOString() })
      .eq("id", org)
      .select("id");
    if (error) throw new Error(error.message);
    if (!Array.isArray(updated) || updated.length === 0) {
      throw new Error("Apenas o proprietário ou um administrador pode configurar este workspace.");
    }

    if (data.applyTemplate) {
      const stages = pipelineTemplateFor(data.segment);
      const { count } = await supabase
        .from("pipelines")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org);

      const { data: pipeline, error: pipelineError } = await supabase
        .from("pipelines")
        .insert({
          organization_id: org,
          name: "Pipeline do negócio",
          description: "Criado a partir do modelo sugerido para o seu segmento.",
          position: count ?? 0,
        })
        .select("id")
        .single();
      if (pipelineError) throw new Error(pipelineError.message);

      const rows = stages.map((name, index) => ({
        organization_id: org,
        pipeline_id: pipeline.id,
        name,
        key: slug(name) || `etapa_${index + 1}`,
        color: STAGE_COLORS[index % STAGE_COLORS.length]!,
        position: index,
      }));
      const { error: stageError } = await supabase.from("pipeline_stages").insert(rows);
      if (stageError) throw new Error(stageError.message);
    }

    return { ok: true };
  });

/** Estado do acesso oficial Veazzy do workspace atual (para o aviso no topo). */
export const getMyVeazzyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (!profile?.organization_id) return { isVeazzyClient: false as const };

    const { data: org } = await supabase
      .from("organizations")
      .select("is_veazzy_client, veazzy_access_expires_at, workspace_type, segment, onboarding_completed_at")
      .eq("id", profile.organization_id)
      .maybeSingle();
    if (!org?.is_veazzy_client) return { isVeazzyClient: false as const };

    const expiresAt = (org.veazzy_access_expires_at as string | null) ?? null;
    return {
      isVeazzyClient: true as const,
      expiresAt,
      msLeft: expiresAt ? new Date(expiresAt).getTime() - Date.now() : null,
    };
  });
