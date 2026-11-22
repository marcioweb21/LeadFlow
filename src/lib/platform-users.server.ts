import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  MODULES,
  applyOverrides,
  modulesForRoles,
  workspacePermissions,
  type AssignableRole,
} from "@/lib/access-control";
import { createTeamMember, detachMember, setRole, workspaceRoleFor } from "@/lib/settings.server";

/**
 * Administração de contas da plataforma (todas as empresas). Só é chamada
 * depois de requirePlatformAdmin; usa a service role para enxergar tudo.
 */

// Tabelas novas ainda fora dos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Untyped = any;
const db = () => supabaseAdmin as Untyped;

function fail(message: string): never {
  throw new Error(message);
}

type AuthUser = {
  id: string;
  email?: string;
  created_at: string;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  banned_until?: string | null;
  user_metadata?: Record<string, unknown>;
};

async function allAuthUsers(): Promise<AuthUser[]> {
  const users: AuthUser[] = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail(error.message);
    const batch = (data?.users ?? []) as AuthUser[];
    users.push(...batch);
    if (batch.length < 200) break;
  }
  return users;
}

export async function listPlatformUsers() {
  const [users, orgsRes, membersRes, rolesRes, adminsRes, overridesRes, profilesRes] = await Promise.all([
    allAuthUsers(),
    db().from("organizations").select("id, name").order("name"),
    db().from("workspace_members").select("organization_id, user_id, role, status"),
    db().from("user_roles").select("organization_id, user_id, role"),
    db().from("platform_admins").select("user_id, role"),
    db().from("user_module_access").select("organization_id, user_id, module, enabled"),
    db().from("profiles").select("id, full_name, organization_id"),
  ]);
  for (const r of [orgsRes, membersRes, rolesRes, adminsRes, overridesRes, profilesRes]) if (r.error) fail(r.error.message);

  const orgs = (orgsRes.data ?? []) as { id: string; name: string }[];
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const members = (membersRes.data ?? []) as { organization_id: string; user_id: string; role: string; status: string }[];
  const roles = (rolesRes.data ?? []) as { organization_id: string; user_id: string; role: string }[];
  const admins = new Map(((adminsRes.data ?? []) as { user_id: string; role: string }[]).map((a) => [a.user_id, a.role]));
  const overrides = (overridesRes.data ?? []) as { organization_id: string; user_id: string; module: string; enabled: boolean }[];
  const profiles = new Map(
    ((profilesRes.data ?? []) as { id: string; full_name: string | null; organization_id: string | null }[]).map((p) => [p.id, p]),
  );

  // Permissões efetivas de cada workspace envolvido (personalizadas ou padrão).
  const orgIds = Array.from(new Set(members.map((m) => m.organization_id)));
  const permsByOrg = new Map(
    await Promise.all(orgIds.map(async (id) => [id, await workspacePermissions(db(), id)] as const)),
  );

  const now = Date.now();
  const rows = users.map((u) => {
    const profile = profiles.get(u.id);
    const workspaces = members
      .filter((m) => m.user_id === u.id && m.status === "active")
      .map((m) => {
        const role = roles.find((r) => r.user_id === u.id && r.organization_id === m.organization_id)?.role ?? null;
        const locked = m.role === "owner" || m.role === "admin";
        const fromRole = modulesForRoles(permsByOrg.get(m.organization_id) ?? [], role ? [role] : []);
        const own = Object.fromEntries(
          overrides
            .filter((o) => o.user_id === u.id && o.organization_id === m.organization_id)
            .map((o) => [o.module, o.enabled]),
        ) as Record<string, boolean>;
        const effective = locked
          ? { modules: MODULES.map((x) => x.key) as string[] }
          : applyOverrides(fromRole, Object.entries(own).map(([module, enabled]) => ({ module, enabled })));
        return {
          orgId: m.organization_id,
          orgName: orgName.get(m.organization_id) ?? "—",
          workspaceRole: m.role,
          role,
          active: profile?.organization_id === m.organization_id,
          access: { locked, roleModules: fromRole.modules as string[], overrides: own, modules: effective.modules as string[] },
        };
      })
      .sort((a, b) => a.orgName.localeCompare(b.orgName));

    return {
      id: u.id,
      email: u.email ?? "",
      name: profile?.full_name ?? (u.user_metadata?.["full_name"] as string | undefined) ?? null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      confirmed: Boolean(u.email_confirmed_at),
      blocked: Boolean(u.banned_until && new Date(u.banned_until).getTime() > now),
      platformAdmin: admins.has(u.id),
      platformRole: admins.get(u.id) ?? null,
      workspaces,
    };
  });

  rows.sort((a, b) => (b.lastSignInAt ?? b.createdAt).localeCompare(a.lastSignInAt ?? a.createdAt));
  return { users: rows, organizations: orgs, modules: MODULES.map((m) => ({ key: m.key, label: m.label })) };
}

async function assertOrgExists(orgId: string) {
  const { data } = await db().from("organizations").select("id").eq("id", orgId).maybeSingle();
  if (!data) fail("Organização não encontrada.");
}

async function membershipOf(orgId: string, userId: string) {
  const { data } = await db()
    .from("workspace_members")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .maybeSingle();
  return (data?.role as string | undefined) ?? null;
}

/** Cria a conta (ou vincula uma existente) já dentro de uma organização. */
export async function createPlatformUser(input: {
  email: string;
  fullName: string;
  password?: string | undefined;
  orgId: string;
  role: AssignableRole;
  platformAdmin: boolean;
}) {
  await assertOrgExists(input.orgId);
  const result = await createTeamMember(input.orgId, input.email, input.role, input.fullName, input.password);
  if (input.platformAdmin) {
    const { data: profile } = await db().from("profiles").select("id").eq("email", result.email).maybeSingle();
    if (profile?.id) await setPlatformAdmin(profile.id as string, true, null);
  }
  return result;
}

export async function addUserToWorkspace(userId: string, orgId: string, role: AssignableRole) {
  await assertOrgExists(orgId);
  const current = await membershipOf(orgId, userId);
  if (current !== "owner") {
    const { error } = await db()
      .from("workspace_members")
      .upsert(
        { organization_id: orgId, user_id: userId, role: workspaceRoleFor(role), status: "active" },
        { onConflict: "organization_id,user_id" },
      );
    if (error) fail(error.message);
  }
  await setRole(orgId, userId, role);
  // Se a pessoa não tinha workspace ativo, passa a entrar neste.
  await db().from("profiles").update({ organization_id: orgId }).eq("id", userId).is("organization_id", null);
}

export async function setUserWorkspaceRole(userId: string, orgId: string, role: AssignableRole) {
  const current = await membershipOf(orgId, userId);
  if (!current) fail("Esta pessoa não faz parte desta organização.");
  if (current === "owner") fail("O proprietário não muda de papel por aqui. Transfira a propriedade antes.");
  await setRole(orgId, userId, role);
}

export async function removeUserFromWorkspace(userId: string, orgId: string) {
  const current = await membershipOf(orgId, userId);
  if (!current) return;
  if (current === "owner") fail("Não é possível remover o proprietário. Transfira a propriedade antes.");
  await detachMember(orgId, userId);
  await db().from("user_module_access").delete().eq("organization_id", orgId).eq("user_id", userId);
}

export async function setUserBlocked(userId: string, blocked: boolean, actorId: string) {
  if (userId === actorId) fail("Você não pode bloquear a própria conta.");
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    ban_duration: blocked ? "876000h" : "none",
  } as never);
  if (error) fail(error.message);
}

export async function setUserPassword(userId: string, password: string) {
  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });
  if (error) fail(/weak|at least/i.test(error.message) ? "Senha fraca: use pelo menos 8 caracteres." : error.message);
}

export async function setPlatformAdmin(userId: string, enabled: boolean, actorId: string | null) {
  if (!enabled && userId === actorId) fail("Você não pode tirar o seu próprio acesso de administrador geral.");
  if (enabled) {
    const { error } = await db()
      .from("platform_admins")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id", ignoreDuplicates: true });
    if (error) fail(error.message);
    return;
  }
  const { count } = await db().from("platform_admins").select("user_id", { count: "exact", head: true });
  if ((count ?? 0) <= 1) fail("A plataforma precisa de pelo menos um administrador geral.");
  const { error } = await db().from("platform_admins").delete().eq("user_id", userId);
  if (error) fail(error.message);
}

export async function deletePlatformUser(userId: string, actorId: string) {
  if (userId === actorId) fail("Você não pode excluir a própria conta.");
  // Nenhuma empresa pode ficar sem dono.
  const { data: owned } = await db()
    .from("workspace_members")
    .select("organization_id")
    .eq("user_id", userId)
    .eq("role", "owner")
    .eq("status", "active");
  for (const row of (owned ?? []) as { organization_id: string }[]) {
    const { count } = await db()
      .from("workspace_members")
      .select("user_id", { count: "exact", head: true })
      .eq("organization_id", row.organization_id)
      .eq("role", "owner")
      .eq("status", "active");
    if ((count ?? 0) <= 1) {
      const { data: org } = await db().from("organizations").select("name").eq("id", row.organization_id).maybeSingle();
      fail(`Esta pessoa é a única proprietária de "${org?.name ?? "uma organização"}". Transfira a propriedade ou exclua a organização antes.`);
    }
  }
  await db().from("platform_admins").delete().eq("user_id", userId);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) fail(error.message);
}
