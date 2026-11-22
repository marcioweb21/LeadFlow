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

type Supa = {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => any;
};

export type EffectiveAccess = {
  workspaceRole: string | null;
  roles: string[];
  modules: ModuleKey[];
  full: boolean;
};

const ALL_MODULES = (): ModuleKey[] => MODULES.map((m) => m.key);

/** Workspace ativo do usuário (definido no perfil). */
async function activeOrgId(supabase: Supa, userId: string): Promise<string | null> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  return (data?.organization_id as string | null) ?? null;
}

/**
 * Permissões efetivas (papel → permissões) de um workspace: as personalizadas
 * por ele, ou o padrão da plataforma. Mesma regra do banco
 * (public.workspace_role_permissions).
 */
export async function workspacePermissions(
  supabase: Supa,
  orgId: string,
): Promise<{ role: string; permission: string }[]> {
  const { data, error } = await supabase.rpc("workspace_role_permissions", { _org_id: orgId });
  if (error) throw new Error((error as { message?: string }).message ?? "Falha ao ler permissões.");
  return (data ?? []) as { role: string; permission: string }[];
}

/** Áreas que um conjunto de papéis libera, dadas as permissões do workspace. */
export function modulesForRoles(
  perms: { role: string; permission: string }[],
  roles: string[],
): { full: boolean; modules: ModuleKey[] } {
  if (roles.length === 0) return { full: false, modules: ["commercial"] }; // sem papel: só comercial
  const list = perms.filter((p) => roles.includes(p.role)).map((p) => p.permission);
  if (list.includes("*")) return { full: true, modules: ALL_MODULES() };
  return { full: false, modules: ALL_MODULES().filter((key) => list.includes(`module.${key}`)) };
}

/** Aplica as exceções individuais (user_module_access) sobre o acesso do papel. */
export function applyOverrides(
  base: { full: boolean; modules: ModuleKey[] },
  overrides: { module: string; enabled: boolean }[],
): { full: boolean; modules: ModuleKey[] } {
  if (overrides.length === 0) return base;
  const set = new Set<ModuleKey>(base.modules);
  for (const o of overrides) {
    if (!MODULES.some((m) => m.key === o.module)) continue;
    if (o.enabled) set.add(o.module as ModuleKey);
    else set.delete(o.module as ModuleKey);
  }
  const modules = ALL_MODULES().filter((k) => set.has(k));
  return { full: modules.length === MODULES.length && base.full, modules };
}

/**
 * Calcula os módulos liberados para o usuário no workspace ATIVO.
 * O papel não é global: a mesma conta pode ter permissões diferentes em cada
 * workspace. Dono/admin do workspace tem tudo; os demais recebem o que o papel
 * libera NAQUELE workspace, ajustado pelas exceções individuais.
 */
export async function resolveAccess(supabase: Supa, userId: string): Promise<EffectiveAccess> {
  const orgId = await activeOrgId(supabase, userId);
  const membershipQuery = supabase
    .from("workspace_members")
    .select("role, organization_id")
    .eq("user_id", userId)
    .eq("status", "active");
  const { data: membership } = orgId
    ? await membershipQuery.eq("organization_id", orgId).maybeSingle()
    : await membershipQuery.limit(1).maybeSingle();

  const workspaceRole = (membership?.role as string | undefined) ?? null;
  const org = orgId ?? (membership?.organization_id as string | undefined) ?? null;

  const { data: roleRows } = org
    ? await supabase.from("user_roles").select("role").eq("user_id", userId).eq("organization_id", org)
    : { data: [] };
  const roles = Array.from(new Set(((roleRows ?? []) as { role: string }[]).map((r) => r.role)));

  if (workspaceRole === "owner" || workspaceRole === "admin") {
    return { workspaceRole, roles, modules: ALL_MODULES(), full: true };
  }
  if (!org) return { workspaceRole, roles, modules: ["commercial"], full: false };

  const [perms, { data: overrideRows }] = await Promise.all([
    workspacePermissions(supabase, org),
    supabase.from("user_module_access").select("module, enabled").eq("organization_id", org).eq("user_id", userId),
  ]);
  const access = applyOverrides(
    modulesForRoles(perms, roles),
    (overrideRows ?? []) as { module: string; enabled: boolean }[],
  );
  return { workspaceRole, roles, ...access };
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
