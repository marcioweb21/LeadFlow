import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePlatformAdmin } from "@/lib/platform-admin";
import { z } from "zod";

/** Workspaces em que o usuário é membro ativo, com o papel dele em cada um. */
async function listMemberships(supabase: any, userId: string) {
  const { data } = await supabase
    .from("workspace_members")
    .select("organization_id, role, created_at, organizations!workspace_members_organization_id_fkey(id, name, logo_url)")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at");
  return ((data ?? []) as any[])
    .map((m) => ({
      id: m.organization_id as string,
      name: (m.organizations?.name as string | undefined) ?? "Workspace",
      logoUrl: (m.organizations?.logo_url as string | null) ?? null,
      role: m.role as string,
    }))
    .filter((w) => Boolean(w.id));
}

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    // Perfil e associações são independentes → em paralelo (carregado em todas as telas do painel).
    const [{ data: profile }, workspaces] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, organization_id").eq("id", userId).maybeSingle(),
      listMemberships(supabase, userId),
    ]);

    // O workspace ativo precisa ser um dos quais o usuário é membro.
    const activeIsValid = Boolean(profile?.organization_id) && workspaces.some((w) => w.id === profile!.organization_id);
    if (profile && !activeIsValid && workspaces.length > 0) {
      await supabase.from("profiles").update({ organization_id: workspaces[0]!.id }).eq("id", userId);
      profile.organization_id = workspaces[0]!.id;
    }

    if (!profile?.organization_id) {
      return {
        profile: profile ?? null,
        organization: null,
        role: null,
        members: [],
        stages: [],
        pipelineId: null,
        workspaceRole: null,
        workspaces,
      };
    }



    const [{ data: organization }, { data: roles }, { data: memberRows }, { data: pipeline }, { data: stages }] = await Promise.all([
      supabase
        .from("organizations")
        .select(
          "id, name, logo_url, workspace_type, is_veazzy_client, segment, onboarding_completed_at",
        )
        .eq("id", profile.organization_id)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId).eq("organization_id", profile.organization_id),
      supabase
        .from("workspace_members")
        .select("user_id, profiles!workspace_members_user_id_fkey(id, full_name, email)")
        .eq("organization_id", profile.organization_id)
        .eq("status", "active"),
      supabase.from("pipelines").select("id").eq("organization_id", profile.organization_id).eq("is_default", true).maybeSingle(),
      supabase
        .from("pipeline_stages")
        .select("id, name, key, color, position")
        .eq("organization_id", profile.organization_id)
        .order("position"),
    ]);

    const members = (memberRows ?? [])
      .map((m: any) => m.profiles)
      .filter(Boolean) as Array<{ id: string; full_name: string | null; email: string | null }>;

    // Papel do usuário no workspace ativo (pode ser diferente em cada workspace).
    const workspaceRole = workspaces.find((w) => w.id === profile.organization_id)?.role ?? null;

    return {
      profile,
      organization: organization ?? null,
      role: roles?.[0]?.role ?? null,
      members: members ?? [],
      stages: stages ?? [],
      pipelineId: pipeline?.id ?? null,
      workspaceRole,
      workspaces,
    };
  });

/**
 * Cria um workspace novo, isolado, com o usuário atual como owner e o torna ativo.
 * Restrito a administradores da plataforma (cada workspace é uma empresa cliente).
 */
export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ name: z.string().min(2).max(80) }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { createOrganizationForUser } = await import("@/lib/org.server");
    const { orgId } = await createOrganizationForUser(userId, data.name, undefined, { setActive: true });
    return { workspaceId: orgId };
  });

/** Alterna o workspace ativo. Só aceita workspaces em que o usuário é membro ativo. */
export const switchWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("organization_id")
      .eq("user_id", userId)
      .eq("organization_id", data.workspaceId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership) throw new Error("Você não tem acesso a este workspace.");

    const { error } = await supabase
      .from("profiles")
      .update({ organization_id: data.workspaceId })
      .eq("id", userId);
    if (error) throw new Error(error.message);
    return { workspaceId: data.workspaceId };
  });




export const bootstrapOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ name: z.string().min(2), fullName: z.string().optional(), seedDemo: z.boolean().default(true) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (existing?.organization_id) return { orgId: existing.organization_id, created: false };

    // Higienizadores do FlowClean não criam workspace do LeadFlow.
    const { resolveFcContext } = await import("@/lib/flowclean/flowclean.server");
    const fc = await resolveFcContext(userId);
    if (fc?.role === "cleaner") throw new Error("Seu acesso é exclusivo da área do higienizador no FlowClean.");

    const { createOrganizationForUser, seedDemoData } = await import("@/lib/org.server");
    const { orgId, pipelineId } = await createOrganizationForUser(userId, data.name, data.fullName);
    if (data.seedDemo) await seedDemoData(orgId, pipelineId, userId);
    return { orgId, created: true };
  });

export const clearDemoData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem limpar os dados de demonstração");
    const { clearDemo } = await import("@/lib/org.server");
    await clearDemo(profile.organization_id);
    return { ok: true };
  });

export const updateOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
    if (!profile?.organization_id) throw new Error("Organização não encontrada");
    const { error } = await supabase.from("organizations").update({ name: data.name }).eq("id", profile.organization_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
