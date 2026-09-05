import { supabaseAdmin } from "@/integrations/supabase/client.server";

type Role = "admin" | "manager" | "sdr" | "viewer";

export async function setRole(orgId: string, userId: string, role: Role) {
  await supabaseAdmin.from("user_roles").delete().eq("organization_id", orgId).eq("user_id", userId);
  const { error } = await supabaseAdmin.from("user_roles").insert({ organization_id: orgId, user_id: userId, role });
  if (error) throw new Error(error.message);
}

function tempPassword() {
  return `Ag-${Math.random().toString(36).slice(2, 8)}${Math.floor(Math.random() * 90 + 10)}`;
}

export async function createTeamMember(
  orgId: string,
  email: string,
  role: Role,
  fullName?: string,
  customPassword?: string,
) {
  const password = customPassword?.trim() ? customPassword.trim() : tempPassword();
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName ?? email.split("@")[0] },
  });
  if (error || !data.user) throw new Error(error?.message ?? "Não foi possível criar o usuário");

  // Membership do workspace: acesso é concedido apenas a este workspace.
  await supabaseAdmin.from("workspace_members").upsert(
    {
      organization_id: orgId,
      user_id: data.user.id,
      role: role === "admin" ? "admin" : role === "manager" ? "manager" : "member",
      status: "active",
    },
    { onConflict: "organization_id,user_id" },
  );

  await supabaseAdmin
    .from("profiles")
    .upsert({ id: data.user.id, organization_id: orgId, email, full_name: fullName ?? email.split("@")[0]! });
  await setRole(orgId, data.user.id, role);

  return { email, password };
}

export async function detachMember(orgId: string, userId: string) {
  await supabaseAdmin.from("workspace_members").delete().eq("organization_id", orgId).eq("user_id", userId);
  await supabaseAdmin.from("user_roles").delete().eq("organization_id", orgId).eq("user_id", userId);
  await supabaseAdmin.from("profiles").update({ organization_id: null }).eq("id", userId).eq("organization_id", orgId);
  await supabaseAdmin.from("leads").update({ owner_id: null }).eq("organization_id", orgId).eq("owner_id", userId);
  await supabaseAdmin.from("tasks").update({ assigned_to: null }).eq("organization_id", orgId).eq("assigned_to", userId);
}

