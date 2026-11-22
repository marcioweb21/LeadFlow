import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  ASSIGNABLE_ROLES,
  MODULES,
  MODULE_PERMISSIONS,
  requireWorkspaceAdmin,
  resolveAccess,
  workspacePermissions,
  type ModuleKey,
} from "@/lib/access-control";

// Tabelas novas ainda fora dos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Untyped = any;
type Supa = { from: (table: string) => Untyped; rpc: (fn: string, args?: Record<string, unknown>) => Untyped };

/** Acesso efetivo do usuário logado (usado pelo menu e pelos guards de tela). */
export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    return resolveAccess(supabase, userId);
  });


/** Workspace ativo de quem está chamando (perfil). */
async function activeOrg(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  const orgId = (data?.organization_id as string | null) ?? null;
  if (!orgId) throw new Error("Nenhum workspace ativo.");
  return orgId;
}

/** Matriz papel × módulo do workspace ativo, para a tela de permissões. */
export const getRoleAccessMatrix = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await activeOrg(supabase, userId);
    const rows = await workspacePermissions(supabase, orgId);

    const matrix = ASSIGNABLE_ROLES.map((role) => {
      const perms = rows.filter((r) => r.role === role).map((r) => r.permission);
      const full = perms.includes("*");
      return {
        role,
        full,
        modules: MODULES.map((m) => m.key).filter((key) => full || perms.includes(`module.${key}`)),
      };
    });

    return { modules: MODULES.map((m) => ({ ...m })), matrix };
  });

const setInput = z.object({
  role: z.enum(ASSIGNABLE_ROLES),
  module: z.string().min(1),
  enabled: z.boolean(),
});

/**
 * Garante que o workspace tenha uma cópia própria das permissões antes de
 * alterá-las, para a mudança não afetar outros workspaces.
 */
async function ensureWorkspaceCopy(supabase: Supa, orgId: string) {
  const { count } = await supabase
    .from("role_permissions")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId);
  if ((count ?? 0) > 0) return;
  const { data: defaults, error } = await supabase
    .from("role_permissions")
    .select("role, permission")
    .is("organization_id", null);
  if (error) throw new Error(error.message);
  const rows = ((defaults ?? []) as { role: string; permission: string }[]).map((r) => ({
    organization_id: orgId,
    role: r.role,
    permission: r.permission,
  }));
  if (rows.length) {
    const { error: insertError } = await supabase.from("role_permissions").insert(rows);
    if (insertError) throw new Error(insertError.message);
  }
}

/** Liga/desliga o acesso de um papel a um módulo NO WORKSPACE ATIVO. Somente owner/admin. */
export const setRoleModuleAccess = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAdmin])
  .inputValidator((input) => setInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const moduleKey = data.module as ModuleKey;
    if (!MODULES.some((m) => m.key === moduleKey)) throw new Error("Módulo inválido.");
    const orgId = await activeOrg(supabase, userId);
    await ensureWorkspaceCopy(supabase, orgId);

    // O módulo controla a navegação; as permissões finas destravam os dados no banco.
    const permissions = [`module.${moduleKey}`, ...MODULE_PERMISSIONS[moduleKey]];

    // Remove e recria: evita depender de índice único para o upsert.
    const { error: delError } = await supabase
      .from("role_permissions")
      .delete()
      .eq("organization_id", orgId)
      .eq("role", data.role)
      .in("permission", permissions);
    if (delError) throw new Error(delError.message);
    if (data.enabled) {
      const { error } = await supabase
        .from("role_permissions")
        .insert(permissions.map((permission) => ({ organization_id: orgId, role: data.role, permission })));
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

const memberModuleInput = z.object({
  userId: z.string().uuid(),
  module: z.enum(MODULES.map((m) => m.key) as [ModuleKey, ...ModuleKey[]]),
  /** true libera, false bloqueia, null volta a seguir o papel. */
  enabled: z.boolean().nullable(),
});

/** Exceção individual: libera ou bloqueia uma área para uma pessoa do workspace. */
export const setMemberModuleAccess = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAdmin])
  .inputValidator((input) => memberModuleInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await activeOrg(supabase, userId);
    const { setUserModuleAccess } = await import("@/lib/access.server");
    await setUserModuleAccess(orgId, data.userId, data.module, data.enabled, userId);
    return { ok: true };
  });

/** Remove todas as exceções de uma pessoa: ela volta a seguir só o papel. */
export const resetMemberModuleAccess = createServerFn({ method: "POST" })
  .middleware([requireWorkspaceAdmin])
  .inputValidator((input) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await activeOrg(supabase, userId);
    const { clearUserModuleAccess } = await import("@/lib/access.server");
    await clearUserModuleAccess(orgId, data.userId);
    return { ok: true };
  });
