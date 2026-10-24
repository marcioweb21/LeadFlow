import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isPlatformAdmin } from "@/lib/platform-admin";

type Supa = {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};

type Ctx = { supabase: Supa; userId: string };

/** Membership do usuário no workspace ativo do perfil. */
async function activeMembership(supabase: Supa, userId: string) {
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", userId)
    .maybeSingle();
  const orgId = (profile?.organization_id as string | null) ?? null;
  if (!orgId) return null;
  const { data } = await supabase
    .from("workspace_members")
    .select("organization_id, role")
    .eq("user_id", userId)
    .eq("organization_id", orgId)
    .eq("status", "active")
    .maybeSingle();
  return (data ?? null) as { organization_id: string; role: string } | null;
}

/** Membership do usuário em um workspace específico. */
async function membershipIn(supabase: Supa, userId: string, orgId: string) {
  const { data } = await supabase
    .from("workspace_members")
    .select("id, role, status")
    .eq("user_id", userId)
    .eq("organization_id", orgId)
    .eq("status", "active")
    .maybeSingle();
  return (data ?? null) as { id: string; role: string; status: string } | null;
}

async function requireOwnerOrAdmin(supabase: Supa, userId: string) {
  const membership = await activeMembership(supabase, userId);
  if (!membership) throw new Error("Você ainda não possui um workspace.");
  if (membership.role !== "owner" && membership.role !== "admin") {
    throw new Error("Apenas o dono ou administradores do workspace podem fazer isso.");
  }
  return membership;
}

/** Convites pendentes do workspace atual. */
export const listInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const membership = await activeMembership(supabase, userId);
    if (!membership) return [];
    const { data, error } = await supabase
      .from("workspace_invitations")
      .select("id, email, role, status, expires_at, created_at")
      .eq("organization_id", membership.organization_id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{
      id: string;
      email: string;
      role: string;
      status: string;
      expires_at: string;
      created_at: string;
    }>;
  });

const inviteInput = z.object({
  email: z.string().email(),
  role: z.enum(["admin", "manager", "member"]).default("member"),
});

/** Cria um convite para o workspace do usuário atual. */
export const createInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => inviteInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const membership = await requireOwnerOrAdmin(supabase, userId);
    const email = data.email.trim().toLowerCase();

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // O convite só não faz sentido se a pessoa já for membro DESTE workspace.
    const { data: existingProfile } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existingProfile?.id) {
      const { data: existingMember } = await supabaseAdmin
        .from("workspace_members")
        .select("id")
        .eq("user_id", existingProfile.id)
        .eq("organization_id", membership.organization_id)
        .eq("status", "active")
        .maybeSingle();
      if (existingMember) {
        throw new Error("Esta pessoa já faz parte deste workspace.");
      }
    }

    // Um convite pendente por e-mail e workspace. Comparação exata: convites são
    // sempre gravados em minúsculas, e `ilike` trataria `_`/`%` como curingas.
    await supabaseAdmin
      .from("workspace_invitations")
      .update({ status: "revoked" })
      .eq("organization_id", membership.organization_id)
      .eq("status", "pending")
      .eq("email", email);


    const { data: invitation, error } = await supabase
      .from("workspace_invitations")
      .insert({
        organization_id: membership.organization_id,
        email,
        role: data.role,
        invited_by: userId,
      })
      .select("id, email, role, token, expires_at")
      .single();
    if (error) throw new Error(error.message);
    return invitation as { id: string; email: string; role: string; token: string; expires_at: string };
  });

/** Revoga um convite pendente do próprio workspace. */
export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const membership = await requireOwnerOrAdmin(supabase, userId);
    const { error } = await supabase
      .from("workspace_invitations")
      .update({ status: "revoked" })
      .eq("id", data.id)
      .eq("organization_id", membership.organization_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Detalhes públicos mínimos de um convite (para a tela de aceite). */
export const getInvitation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invite } = await supabaseAdmin
      .from("workspace_invitations")
      .select("id, email, role, status, expires_at, organization_id, organizations(name)")
      .eq("token", data.token)
      .maybeSingle();
    if (!invite) throw new Error("Convite não encontrado.");
    const membership = await membershipIn(supabase, userId, invite.organization_id as string);
    return {
      workspaceName: (invite.organizations as { name: string } | null)?.name ?? "Workspace",
      email: invite.email as string,
      role: invite.role as string,
      status: invite.status as string,
      expired: new Date(invite.expires_at as string).getTime() < Date.now(),
      alreadyInWorkspace: Boolean(membership),
    };
  });

/** Aceita um convite e passa a operar dentro do novo workspace. */
export const acceptInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invite } = await supabaseAdmin
      .from("workspace_invitations")
      .select("id, organization_id, email, role, status, expires_at, invited_by")
      .eq("token", data.token)
      .maybeSingle();

    if (!invite || invite.status !== "pending") throw new Error("Convite inválido ou já utilizado.");
    if (new Date(invite.expires_at).getTime() < Date.now()) throw new Error("Este convite expirou.");

    const { data: profile } = await supabaseAdmin.from("profiles").select("email").eq("id", userId).maybeSingle();
    if ((profile?.email ?? "").toLowerCase() !== String(invite.email).toLowerCase()) {
      throw new Error("Este convite foi enviado para outro e-mail.");
    }

    const { error: memberError } = await supabaseAdmin.from("workspace_members").upsert(
      {
        organization_id: invite.organization_id,
        user_id: userId,
        role: invite.role,
        status: "active",
        joined_at: new Date().toISOString(),
        invited_by: invite.invited_by ?? null,
      },
      { onConflict: "organization_id,user_id" },
    );
    if (memberError) throw new Error(memberError.message);

    await supabaseAdmin.from("profiles").update({ organization_id: invite.organization_id }).eq("id", userId);
    await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: userId, organization_id: invite.organization_id, role: invite.role === "admin" ? "admin" : "sdr" },
        { onConflict: "user_id,organization_id,role" },
      );
    await supabaseAdmin.from("workspace_invitations").update({ status: "accepted" }).eq("id", invite.id);

    return { workspaceId: invite.organization_id as string };
  });

/**
 * Exclusão definitiva do workspace. Só o dono (ou um administrador da
 * plataforma) pode executar, e o nome precisa ser confirmado.
 */
export const deleteWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ workspaceId: z.string().uuid(), confirmation: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;

    const platform = await isPlatformAdmin(supabase);
    if (!platform) {
      const membership = await membershipIn(supabase, userId, data.workspaceId);
      if (!membership || membership.role !== "owner") {
        throw new Error("Apenas o dono do workspace pode excluí-lo.");
      }
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("id, name")
      .eq("id", data.workspaceId)
      .maybeSingle();
    if (!org) throw new Error("Workspace não encontrado.");
    if (data.confirmation.trim() !== org.name) throw new Error("O nome digitado não confere.");

    // Todas as tabelas operacionais referenciam organization_id com ON DELETE CASCADE.
    await supabaseAdmin.from("profiles").update({ organization_id: null }).eq("organization_id", org.id);
    const { error } = await supabaseAdmin.from("organizations").delete().eq("id", org.id);
    if (error) throw new Error(error.message);

    return { ok: true };
  });

/** Convites pendentes endereçados ao e-mail do usuário atual. */
export const listMyInvitations = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("email").eq("id", userId).maybeSingle();
    const email = (profile?.email ?? "").toLowerCase();
    if (!email) return [];

    const { data } = await supabaseAdmin
      .from("workspace_invitations")
      .select("id, token, role, status, expires_at, organization_id, organizations(name)")
      .eq("status", "pending")
      .eq("email", email)
      .order("created_at", { ascending: false });

    const now = Date.now();
    return ((data ?? []) as any[])
      .filter((row) => new Date(row.expires_at).getTime() > now)
      .map((row) => ({
        id: row.id as string,
        token: row.token as string,
        role: row.role as string,
        expiresAt: row.expires_at as string,
        workspaceId: row.organization_id as string,
        workspaceName: (row.organizations?.name as string | undefined) ?? "Workspace",
      }));
  });

/** Recusa um convite recebido. */
export const declineInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles").select("email").eq("id", userId).maybeSingle();
    const { data: invite } = await supabaseAdmin
      .from("workspace_invitations")
      .select("id, email, status")
      .eq("token", data.token)
      .maybeSingle();
    if (!invite || invite.status !== "pending") throw new Error("Convite inválido ou já utilizado.");
    if ((profile?.email ?? "").toLowerCase() !== String(invite.email).toLowerCase()) {
      throw new Error("Este convite foi enviado para outro e-mail.");
    }
    const { error } = await supabaseAdmin
      .from("workspace_invitations")
      .update({ status: "declined" })
      .eq("id", invite.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Sai de um workspace. O único dono precisa transferir a propriedade antes. */
export const leaveWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const membership = await membershipIn(supabase, userId, data.workspaceId);
    if (!membership) throw new Error("Você não faz parte deste workspace.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    if (membership.role === "owner") {
      const { data: owners } = await supabaseAdmin
        .from("workspace_members")
        .select("user_id")
        .eq("organization_id", data.workspaceId)
        .eq("role", "owner")
        .eq("status", "active");
      if ((owners ?? []).length <= 1) {
        throw new Error(
          "Você é o proprietário deste workspace. Antes de sair, transfira a propriedade para outro membro.",
        );
      }
    }

    const { error } = await supabaseAdmin
      .from("workspace_members")
      .delete()
      .eq("organization_id", data.workspaceId)
      .eq("user_id", userId);
    if (error) throw new Error(error.message);

    await supabaseAdmin.from("user_roles").delete().eq("organization_id", data.workspaceId).eq("user_id", userId);

    // Reposiciona o workspace ativo em outro workspace disponível.
    const { data: remaining } = await supabaseAdmin
      .from("workspace_members")
      .select("organization_id")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at")
      .limit(1)
      .maybeSingle();
    await supabaseAdmin
      .from("profiles")
      .update({ organization_id: remaining?.organization_id ?? null })
      .eq("id", userId);

    return { workspaceId: (remaining?.organization_id as string | undefined) ?? null };
  });

/** Transfere a propriedade do workspace para outro membro ativo. */
export const transferOwnership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ workspaceId: z.string().uuid(), userId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const membership = await membershipIn(supabase, userId, data.workspaceId);
    if (!membership || membership.role !== "owner") {
      throw new Error("Apenas o proprietário pode transferir a propriedade.");
    }
    if (data.userId === userId) throw new Error("Escolha outro membro do workspace.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const target = await membershipIn(supabaseAdmin as unknown as Supa, data.userId, data.workspaceId);
    if (!target) throw new Error("A pessoa escolhida não é membro ativo deste workspace.");

    const { error } = await supabaseAdmin
      .from("workspace_members")
      .update({ role: "owner" })
      .eq("organization_id", data.workspaceId)
      .eq("user_id", data.userId);
    if (error) throw new Error(error.message);

    const { error: demote } = await supabaseAdmin
      .from("workspace_members")
      .update({ role: "admin" })
      .eq("organization_id", data.workspaceId)
      .eq("user_id", userId);
    if (demote) throw new Error(demote.message);

    return { ok: true };
  });
