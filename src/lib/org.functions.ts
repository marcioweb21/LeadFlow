import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getWorkspace = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, organization_id")
      .eq("id", userId)
      .maybeSingle();

    // Sem workspace ativo: se já houver membership, ativa a primeira antes de seguir.
    if (profile && !profile.organization_id) {
      const { data: firstMembership } = await supabase
        .from("workspace_members")
        .select("organization_id")
        .eq("user_id", userId)
        .eq("status", "active")
        .order("created_at")
        .limit(1)
        .maybeSingle();
      if (firstMembership?.organization_id) {
        await supabase.from("profiles").update({ organization_id: firstMembership.organization_id }).eq("id", userId);
        profile.organization_id = firstMembership.organization_id;
      }
    }

    if (!profile?.organization_id) {
      return {
        profile: profile ?? null,
        organization: null,
        role: null,
        members: [],
        stages: [],
        pipelineId: null,
        workspaces: [] as Array<{ id: string; name: string; slug: string; logoUrl: string | null; role: string }>,
        workspaceRole: null,
      };
    }


    const [{ data: organization }, { data: roles }, { data: memberRows }, { data: pipeline }] = await Promise.all([
      supabase.from("organizations").select("id, name, logo_url").eq("id", profile.organization_id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId).eq("organization_id", profile.organization_id),
      supabase
        .from("workspace_members")
        .select("user_id, profiles!workspace_members_user_id_fkey(id, full_name, email)")
        .eq("organization_id", profile.organization_id)
        .eq("status", "active"),
      supabase.from("pipelines").select("id").eq("organization_id", profile.organization_id).eq("is_default", true).maybeSingle(),
    ]);

    const members = (memberRows ?? [])
      .map((m: any) => m.profiles)
      .filter(Boolean) as Array<{ id: string; full_name: string | null; email: string | null }>;


    const { data: stages } = await supabase
      .from("pipeline_stages")
      .select("id, name, key, color, position")
      .eq("organization_id", profile.organization_id)
      .order("position");

    // Workspaces em que o usuário possui membership ativa (fonte do switcher).
    const { data: memberships } = await supabase
      .from("workspace_members")
      .select("organization_id, role, organizations(id, name, slug, logo_url, status)")
      .eq("user_id", userId)
      .eq("status", "active");

    const workspaces = (memberships ?? [])
      .map((m) => {
        const org = m.organizations as { id: string; name: string; slug: string; logo_url: string | null } | null;
        return org ? { id: org.id, name: org.name, slug: org.slug, logoUrl: org.logo_url, role: m.role } : null;
      })
      .filter((w): w is NonNullable<typeof w> => w !== null)
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      profile,
      organization: organization ?? null,
      role: roles?.[0]?.role ?? null,
      members: members ?? [],
      stages: stages ?? [],
      pipelineId: pipeline?.id ?? null,
      workspaces,
      workspaceRole: workspaces.find((w) => w.id === profile.organization_id)?.role ?? null,
    };
  });

/** Troca o workspace ativo. A troca só é aceita se o usuário for membro ativo. */
export const switchWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("organization_id")
      .eq("organization_id", data.workspaceId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership) throw new Error("Você não tem acesso a este workspace");

    const { error } = await supabase
      .from("profiles")
      .update({ organization_id: data.workspaceId })
      .eq("id", userId);
    if (error) throw new Error(error.message);
    return { workspaceId: data.workspaceId };
  });

/** Cria um workspace novo, isolado, com o usuário atual como owner. */
export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2).max(80) }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { createOrganizationForUser } = await import("@/lib/org.server");
    const { orgId } = await createOrganizationForUser(userId, data.name, undefined, { setActive: true });
    return { workspaceId: orgId };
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
