import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Controle de acesso por módulo.
 *
 * As permissões ficam em `public.role_permissions` (`module.<chave>`), são lidas
 * a partir dos papéis do usuário (`user_roles`) e do papel dele no workspace
 * (`workspace_members`). Owner/admin do workspace e papéis com a permissão `*`
 * têm acesso total. A verificação roda no servidor — o frontend apenas esconde
 * o que já é bloqueado aqui.
 */

export const MODULES = [
  { key: "commercial", label: "Comercial (CRM, pipeline, agenda, conversas)" },
  { key: "clients", label: "Clientes" },
  { key: "management", label: "Gestão (visão do negócio, contratos, SOS)" },
  { key: "finance", label: "Financeiro" },
  { key: "people", label: "Gestão de pessoas e salários" },
  { key: "automations", label: "Automações e integrações" },
  { key: "settings", label: "Configurações do sistema" },
] as const;

export type ModuleKey = (typeof MODULES)[number]["key"];

/**
 * Permissões granulares que cada módulo implica.
 *
 * As policies do banco (has_permission) usam permissões finas como
 * `finance.view`. Ligar um módulo na tela precisa conceder também essas
 * permissões, senão a tela abre mas o banco devolve zero linhas.
 */
export const MODULE_PERMISSIONS: Record<ModuleKey, string[]> = {
  commercial: [],
  clients: ["clients.view", "clients.create", "clients.edit"],
  management: ["management.view", "contracts.view", "contracts.create", "contracts.edit"],
  finance: ["finance.view", "finance.create", "finance.edit", "finance.approve"],
  people: ["people.view", "people.create", "people.edit", "people.view_salary"],
  automations: [],
  settings: [],
};

export const ASSIGNABLE_ROLES = ["admin", "ceo", "manager", "closer", "sdr", "viewer"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

type Supa = { from: (table: string) => any };

export type EffectiveAccess = {
  workspaceRole: string | null;
  roles: string[];
  modules: ModuleKey[];
  full: boolean;
};

/** Workspace ativo do usuário (definido no perfil). */
async function activeOrgId(supabase: Supa, userId: string): Promise<string | null> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  return (data?.organization_id as string | null) ?? null;
}

/**
 * Calcula os módulos liberados para o usuário no workspace ATIVO.
 * O papel não é global: a mesma conta pode ter permissões diferentes em cada workspace.
 */
export async function resolveAccess(supabase: Supa, userId: string): Promise<EffectiveAccess> {
  const orgId = await activeOrgId(supabase, userId);
  const membershipQuery = supabase
    .from("workspace_members")
    .select("role, organization_id")
    .eq("user_id", userId)
    .eq("status", "active");
  const rolesQuery = supabase.from("user_roles").select("role").eq("user_id", userId);

  const [{ data: membership }, { data: roleRows }] = await Promise.all([
    orgId ? membershipQuery.eq("organization_id", orgId).maybeSingle() : membershipQuery.limit(1).maybeSingle(),
    orgId ? rolesQuery.eq("organization_id", orgId) : rolesQuery,
  ]);

  const workspaceRole = (membership?.role as string | undefined) ?? null;
  const roles = Array.from(new Set(((roleRows ?? []) as { role: string }[]).map((r) => r.role)));

  if (workspaceRole === "owner" || workspaceRole === "admin") {
    return { workspaceRole, roles, modules: MODULES.map((m) => m.key), full: true };
  }

  if (roles.length === 0) {
    // Sem papel definido: acesso mínimo (apenas comercial).
    return { workspaceRole, roles, modules: ["commercial"], full: false };
  }

  const { data: perms } = await supabase.from("role_permissions").select("permission").in("role", roles);
  const list = ((perms ?? []) as { permission: string }[]).map((p) => p.permission);

  if (list.includes("*")) {
    return { workspaceRole, roles, modules: MODULES.map((m) => m.key), full: true };
  }

  const modules = MODULES.map((m) => m.key).filter((key) => list.includes(`module.${key}`));
  return { workspaceRole, roles, modules, full: false };
}

/** Middleware: exige acesso a um módulo específico (inclui autenticação). */
export const requireModule = (module: ModuleKey) =>
  createMiddleware({ type: "function" })
    .middleware([requireSupabaseAuth])
    .server(async ({ next, context }) => {
      const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
      const access = await resolveAccess(supabase, userId);
      if (!access.full && !access.modules.includes(module)) {
        throw new Error("Você não tem permissão para acessar esta área.");
      }
      return next();
    });

/** Middleware: aceita qualquer um dos módulos informados. */
export const requireAnyModule = (modules: ModuleKey[]) =>
  createMiddleware({ type: "function" })
    .middleware([requireSupabaseAuth])
    .server(async ({ next, context }) => {
      const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
      const access = await resolveAccess(supabase, userId);
      if (!access.full && !modules.some((m) => access.modules.includes(m))) {
        throw new Error("Você não tem permissão para acessar esta área.");
      }
      return next();
    });

/** Exige que o usuário seja owner/admin do workspace ATIVO. */
export const requireWorkspaceAdmin = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await activeOrgId(supabase, userId);
    const query = supabase
      .from("workspace_members")
      .select("role")
      .eq("user_id", userId)
      .eq("status", "active");
    const { data } = orgId ? await query.eq("organization_id", orgId).maybeSingle() : await query.limit(1).maybeSingle();
    const role = (data?.role as string | undefined) ?? null;
    if (role !== "owner" && role !== "admin") {
      throw new Error("Apenas administradores podem alterar permissões.");
    }
    return next();
  });
