import { supabaseAdmin } from "@/integrations/supabase/client.server";

import type { AssignableRole } from "@/lib/access-control";

type Role = AssignableRole;

/** Nível no workspace que acompanha cada papel (o dono nunca é rebaixado por aqui). */
export function workspaceRoleFor(role: Role): "admin" | "manager" | "member" {
  return role === "admin" ? "admin" : role === "manager" ? "manager" : "member";
}

export async function setRole(orgId: string, userId: string, role: Role) {
  await supabaseAdmin.from("user_roles").delete().eq("organization_id", orgId).eq("user_id", userId);
  const { error } = await supabaseAdmin.from("user_roles").insert({ organization_id: orgId, user_id: userId, role });
  if (error) throw new Error(error.message);
  // Mantém o nível no workspace coerente com o papel (dono continua dono).
  await supabaseAdmin
    .from("workspace_members")
    .update({ role: workspaceRoleFor(role) })
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .neq("role", "owner");
}

/** Senha provisória aleatória (criptograficamente segura), fácil de digitar. */
function tempPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return `Lf-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("")}`;
}

/** Conta existente com este e-mail (via perfil), se houver. */
async function findUserIdByEmail(email: string): Promise<string | null> {
  const { data } = await supabaseAdmin.from("profiles").select("id").eq("email", email).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/**
 * Dá acesso ao workspace. Se o e-mail ainda não tem conta, cria com a senha
 * informada (ou uma provisória). Se já tem, só vincula: a senha da pessoa não muda.
 */
export async function createTeamMember(
  orgId: string,
  rawEmail: string,
  role: Role,
  fullName?: string,
  customPassword?: string,
): Promise<{ email: string; password: string | null; existing: boolean }> {
  const email = rawEmail.trim().toLowerCase();
  const name = fullName?.trim() || email.split("@")[0]!;
  let userId = await findUserIdByEmail(email);
  let password: string | null = null;

  if (!userId) {
    password = customPassword?.trim() ? customPassword.trim() : tempPassword();
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (error || !data.user) {
      throw new Error(
        /already been registered|already registered/i.test(error?.message ?? "")
          ? "Este e-mail já tem conta, mas sem perfil. Peça para a pessoa entrar uma vez e tente de novo."
          : (error?.message ?? "Não foi possível criar o usuário"),
      );
    }
    userId = data.user.id;
    await supabaseAdmin.from("profiles").upsert({ id: userId, organization_id: orgId, email, full_name: name });
  } else {
    // Conta existente: só aponta o workspace ativo se ela ainda não tiver um.
    await supabaseAdmin.from("profiles").update({ organization_id: orgId }).eq("id", userId).is("organization_id", null);
  }

  // Membership do workspace: acesso é concedido apenas a este workspace.
  const { data: current } = await supabaseAdmin
    .from("workspace_members")
    .select("role")
    .eq("organization_id", orgId)
    .eq("user_id", userId)
    .maybeSingle();
  if (current?.role !== "owner") {
    await supabaseAdmin.from("workspace_members").upsert(
      { organization_id: orgId, user_id: userId, role: workspaceRoleFor(role), status: "active" },
      { onConflict: "organization_id,user_id" },
    );
  }
  await setRole(orgId, userId, role);

  return { email, password, existing: password === null };
}

export async function detachMember(orgId: string, userId: string) {
  await supabaseAdmin.from("workspace_members").delete().eq("organization_id", orgId).eq("user_id", userId);
  await supabaseAdmin.from("user_roles").delete().eq("organization_id", orgId).eq("user_id", userId);
  await supabaseAdmin.from("profiles").update({ organization_id: null }).eq("id", userId).eq("organization_id", orgId);
  await supabaseAdmin.from("leads").update({ owner_id: null }).eq("organization_id", orgId).eq("owner_id", userId);
  await supabaseAdmin.from("tasks").update({ assigned_to: null }).eq("organization_id", orgId).eq("assigned_to", userId);
}

