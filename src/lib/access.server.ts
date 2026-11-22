import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { MODULES, type ModuleKey } from "@/lib/access-control";

// Tabelas novas ainda fora dos tipos gerados do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Untyped = any;

/**
 * Exceções de acesso por usuário (public.user_module_access), gravadas com a
 * service role depois que a função chamadora já validou quem pode alterar.
 * Aqui validamos o alvo: precisa ser membro ativo do workspace e não pode ser
 * dono/admin (esses sempre têm acesso total).
 */
async function assertRestrictableMember(orgId: string, userId: string) {
  const { data, error } = await supabaseAdmin
    .from("workspace_members")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Esta pessoa não faz parte do workspace.");
  if (data.role === "owner" || data.role === "admin") {
    throw new Error("Donos e administradores do workspace sempre têm acesso total.");
  }
}

export async function setUserModuleAccess(
  orgId: string,
  userId: string,
  module: ModuleKey,
  enabled: boolean | null,
  actorId: string,
) {
  if (!MODULES.some((m) => m.key === module)) throw new Error("Área inválida.");
  await assertRestrictableMember(orgId, userId);
  const table = supabaseAdmin.from("user_module_access" as never) as Untyped;
  if (enabled === null) {
    const { error } = await table.delete().eq("organization_id", orgId).eq("user_id", userId).eq("module", module);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await table.upsert(
    { organization_id: orgId, user_id: userId, module, enabled, updated_by: actorId, updated_at: new Date().toISOString() },
    { onConflict: "organization_id,user_id,module" },
  );
  if (error) throw new Error(error.message);
}

export async function clearUserModuleAccess(orgId: string, userId: string) {
  const { error } = await (supabaseAdmin.from("user_module_access" as never) as Untyped)
    .delete()
    .eq("organization_id", orgId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/** Exceções de vários usuários de um workspace: { userId: { module: enabled } }. */
export async function loadModuleOverrides(orgId: string): Promise<Record<string, Record<string, boolean>>> {
  const { data, error } = await (supabaseAdmin.from("user_module_access" as never) as Untyped)
    .select("user_id, module, enabled")
    .eq("organization_id", orgId);
  if (error) throw new Error(error.message);
  const map: Record<string, Record<string, boolean>> = {};
  for (const row of (data ?? []) as { user_id: string; module: string; enabled: boolean }[]) {
    (map[row.user_id] ??= {})[row.module] = row.enabled;
  }
  return map;
}
