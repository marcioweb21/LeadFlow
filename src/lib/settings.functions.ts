import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { ASSIGNABLE_ROLES } from "@/lib/access-control";

async function ctx(supabase: any, userId: string) {
  const { data: profile } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!profile?.organization_id) throw new Error("Organização não encontrada");
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  return { orgId: profile.organization_id as string, isAdmin: !!isAdmin };
}

async function requireAdmin(supabase: any, userId: string) {
  const c = await ctx(supabase, userId);
  if (!c.isAdmin) throw new Error("Apenas administradores podem fazer esta alteração");
  return c;
}

/* ---------------- Etapas do funil ---------------- */

export const createStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2), color: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await requireAdmin(supabase, userId);
    const { data: pipeline } = await supabase
      .from("pipelines")
      .select("id")
      .eq("organization_id", orgId)
      .eq("is_default", true)
      .maybeSingle();
    if (!pipeline) throw new Error("Pipeline padrão não encontrada");
    const { data: last } = await supabase
      .from("pipeline_stages")
      .select("position")
      .eq("pipeline_id", pipeline.id)
      .order("position", { ascending: false })
      .limit(1);
    const key = data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    const { error } = await supabase.from("pipeline_stages").insert({
      organization_id: orgId,
      pipeline_id: pipeline.id,
      name: data.name,
      key: `${key}_${Math.random().toString(36).slice(2, 5)}`,
      color: data.color,
      position: (last?.[0]?.position ?? -1) + 1,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), name: z.string().min(2).optional(), color: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireAdmin(supabase, userId);
    const patch: { name?: string; color?: string } = {};
    if (data.name) patch.name = data.name;
    if (data.color) patch.color = data.color;
    const { error } = await supabase.from("pipeline_stages").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reorderStages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ ids: z.array(z.string().uuid()).min(1) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireAdmin(supabase, userId);
    await Promise.all(
      data.ids.map((id, index) => supabase.from("pipeline_stages").update({ position: index }).eq("id", id)),
    );
    return { ok: true };
  });

export const deleteStage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireAdmin(supabase, userId);
    const { count } = await supabase.from("leads").select("id", { count: "exact", head: true }).eq("stage_id", data.id);
    if ((count ?? 0) > 0) throw new Error("Existem leads nesta etapa. Mova-os antes de excluir.");
    const { error } = await supabase.from("pipeline_stages").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Motivos de perda ---------------- */

export const createLossReason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ name: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await ctx(supabase, userId);
    const { error } = await supabase.from("loss_reasons").insert({ organization_id: orgId, name: data.name });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteLossReason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireAdmin(supabase, userId);
    const { error } = await supabase.from("loss_reasons").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Time e papéis ---------------- */

export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { orgId, isAdmin } = await ctx(supabase, userId);
    // A equipe do workspace vem das memberships, nunca do workspace ativo do perfil.
    const [{ data: memberships }, { data: roles }] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("user_id, role, status, profiles!workspace_members_user_id_fkey(id, full_name, email, created_at)")
        .eq("organization_id", orgId)
        .eq("status", "active"),
      supabase.from("user_roles").select("user_id, role").eq("organization_id", orgId),
    ]);

    // Áreas de cada pessoa: o que o papel libera + exceções individuais (só para admins).
    const { MODULES, workspacePermissions, modulesForRoles, applyOverrides } = await import("@/lib/access-control");
    const perms = await workspacePermissions(supabase as never, orgId);
    const overrides = isAdmin ? await (await import("@/lib/access.server")).loadModuleOverrides(orgId) : {};

    return {
      isAdmin,
      currentUserId: userId,
      modules: MODULES.map((m) => ({ key: m.key, label: m.label })),
      members: (memberships ?? [])
        .map((m: any) => {
          const p = m.profiles;
          if (!p) return null;
          const role = (roles?.find((r: any) => r.user_id === m.user_id)?.role as string | undefined) ?? null;
          const locked = m.role === "owner" || m.role === "admin";
          const fromRole = modulesForRoles(perms, role ? [role] : []);
          const own = overrides[p.id as string] ?? {};
          const effective = locked
            ? { full: true, modules: MODULES.map((x) => x.key) }
            : applyOverrides(fromRole, Object.entries(own).map(([module, enabled]) => ({ module, enabled })));
          return {
            id: p.id,
            full_name: p.full_name,
            email: p.email,
            created_at: p.created_at,
            workspaceRole: m.role,
            role,
            access: {
              locked,
              roleModules: fromRole.modules as string[],
              overrides: own,
              modules: effective.modules as string[],
            },
          };
        })
        .filter((m): m is NonNullable<typeof m> => m !== null),
    };
  });

export const setMemberRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ userId: z.string().uuid(), role: z.enum(ASSIGNABLE_ROLES) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await requireAdmin(supabase, userId);
    const { setRole } = await import("@/lib/settings.server");
    await setRole(orgId, data.userId, data.role);
    return { ok: true };
  });

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        email: z.string().email(),
        fullName: z.string().optional(),
        role: z.enum(ASSIGNABLE_ROLES).default("sdr"),
        password: z.string().min(6).max(72).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await requireAdmin(supabase, userId);
    const { createTeamMember } = await import("@/lib/settings.server");
    return createTeamMember(orgId, data.email, data.role, data.fullName, data.password);
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { orgId } = await requireAdmin(supabase, userId);
    if (data.userId === userId) throw new Error("Você não pode remover a si mesmo");
    const { detachMember } = await import("@/lib/settings.server");
    await detachMember(orgId, data.userId);
    return { ok: true };
  });

/* ---------------- Perfil ---------------- */

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ fullName: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("profiles").update({ full_name: data.fullName }).eq("id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
