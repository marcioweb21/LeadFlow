import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePlatformAdmin } from "@/lib/platform-admin";

/**
 * Contas de teste (convidados) do Lead Flow.
 *
 * Regras de segurança:
 * - o token do convite nunca é armazenado em texto puro (apenas SHA-256);
 * - toda validação (token, limites, prazo, status) ocorre no servidor;
 * - somente administradores da plataforma alteram prazos e status;
 * - o usuário de teste apenas LÊ o próprio prazo, calculado no servidor.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

export type TrialStatus = "pending" | "active" | "expired" | "suspended" | "revoked";

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Reavalia prazos vencidos antes de qualquer leitura administrativa. */
async function expireOverdue(admin: any) {
  const nowIso = new Date().toISOString();
  const { data: overdue } = await admin
    .from("organizations")
    .select("id")
    .eq("account_type", "test")
    .eq("trial_status", "active")
    .not("trial_expires_at", "is", null)
    .lt("trial_expires_at", nowIso);

  const ids = (overdue ?? []).map((o: { id: string }) => o.id);
  if (ids.length === 0) return;

  await admin.from("organizations").update({ trial_status: "expired" }).in("id", ids);
  await admin.from("test_account_requests").update({ status: "expired" }).in("organization_id", ids).eq("status", "active");
  await admin.from("test_account_events").insert(
    ids.map((id: string) => ({ organization_id: id, action: "conta expirada", new_value: "expired" })),
  );
}

async function logEvent(
  admin: any,
  input: {
    requestId?: string | null;
    organizationId?: string | null;
    action: string;
    oldValue?: string | null;
    newValue?: string | null;
    userId?: string | null;
  },
) {
  await admin.from("test_account_events").insert({
    request_id: input.requestId ?? null,
    organization_id: input.organizationId ?? null,
    action: input.action,
    old_value: input.oldValue ?? null,
    new_value: input.newValue ?? null,
    created_by: input.userId ?? null,
  });
}

/* ------------------------------------------------------------------ *
 * Painel administrativo
 * ------------------------------------------------------------------ */

export const getTestAccountsPanel = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await expireOverdue(supabaseAdmin);

    const [{ data: invite }, { data: settings }, { data: requests }] = await Promise.all([
      supabaseAdmin
        .from("test_invites")
        .select("id, status, max_signups, signup_count, created_at, updated_at, revoked_at")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabaseAdmin.from("test_account_settings").select("*").eq("id", true).maybeSingle(),
      supabaseAdmin
        .from("test_account_requests")
        .select("id, full_name, email, company, status, created_at, decided_at, organization_id, invite_id")
        .order("created_at", { ascending: false }),
    ]);

    const orgIds = (requests ?? []).map((r: any) => r.organization_id).filter(Boolean);
    const { data: orgs } = orgIds.length
      ? await supabaseAdmin
          .from("organizations")
          .select("id, name, account_type, trial_status, trial_started_at, trial_expires_at")
          .in("id", orgIds)
      : { data: [] as any[] };
    const orgById = new Map((orgs ?? []).map((o: any) => [o.id, o]));

    const rows = (requests ?? []).map((r: any) => {
      const org = r.organization_id ? orgById.get(r.organization_id) : null;
      const expiresAt: string | null = org?.trial_expires_at ?? null;
      const msLeft = expiresAt ? new Date(expiresAt).getTime() - Date.now() : null;
      return {
        id: r.id as string,
        name: r.full_name as string,
        email: r.email as string,
        company: r.company as string,
        status: (org?.trial_status ?? r.status) as string,
        createdAt: r.created_at as string,
        decidedAt: r.decided_at as string | null,
        organizationId: (r.organization_id ?? null) as string | null,
        workspaceName: (org?.name ?? null) as string | null,
        expiresAt,
        msLeft,
      };
    });

    const totals = {
      total: rows.length,
      active: rows.filter((r) => r.status === "active").length,
      pending: rows.filter((r) => r.status === "pending").length,
      expired: rows.filter((r) => r.status === "expired").length,
      suspended: rows.filter((r) => r.status === "suspended").length,
      revoked: rows.filter((r) => r.status === "revoked").length,
      expiringIn7Days: rows.filter(
        (r) => r.status === "active" && r.msLeft != null && r.msLeft > 0 && r.msLeft <= 7 * 86400000,
      ).length,
    };

    return {
      invite: invite
        ? {
            id: invite.id as string,
            status: invite.status as string,
            maxSignups: invite.max_signups as number,
            signupCount: invite.signup_count as number,
            createdAt: invite.created_at as string,
            updatedAt: invite.updated_at as string,
          }
        : null,
      settings: {
        defaultTrialDays: (settings?.default_trial_days ?? 30) as number,
        maxAccounts: (settings?.max_accounts ?? 10) as number,
        requireApproval: (settings?.require_approval ?? true) as boolean,
        allowMultiplePerEmail: (settings?.allow_multiple_per_email ?? false) as boolean,
        allowNewInvite: (settings?.allow_new_invite ?? true) as boolean,
      },
      rows,
      totals,
    };
  });

/** Gera um novo token e invalida imediatamente o anterior. */
export const generateTestInvite = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ maxSignups: z.number().int().min(1).max(1000).optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: settings } = await supabaseAdmin
      .from("test_account_settings")
      .select("max_accounts, allow_new_invite")
      .eq("id", true)
      .maybeSingle();
    if (settings && settings.allow_new_invite === false) {
      throw new Error("A geração de novos convites está desativada nas configurações.");
    }

    await supabaseAdmin
      .from("test_invites")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("status", "active");

    const token = randomToken();
    const { data: invite, error } = await supabaseAdmin
      .from("test_invites")
      .insert({
        token_hash: await sha256(token),
        max_signups: data.maxSignups ?? settings?.max_accounts ?? 10,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    await logEvent(supabaseAdmin, { action: "convite gerado", newValue: "ativo", userId });
    return { token, inviteId: invite!.id as string };
  });

export const revokeTestInvite = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("test_invites")
      .update({ status: "revoked", revoked_at: new Date().toISOString() })
      .eq("status", "active");
    await logEvent(supabaseAdmin, { action: "convite revogado", newValue: "revogado", userId });
    return { ok: true };
  });

export const updateTestSettings = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z
      .object({
        defaultTrialDays: z.number().int().min(1).max(3650),
        maxAccounts: z.number().int().min(1).max(1000),
        requireApproval: z.boolean(),
        allowMultiplePerEmail: z.boolean(),
        allowNewInvite: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("test_account_settings")
      .update({
        default_trial_days: data.defaultTrialDays,
        max_accounts: data.maxAccounts,
        require_approval: data.requireApproval,
        allow_multiple_per_email: data.allowMultiplePerEmail,
        allow_new_invite: data.allowNewInvite,
      })
      .eq("id", true);
    if (error) throw new Error(error.message);
    await logEvent(supabaseAdmin, { action: "configurações atualizadas", userId });
    return { ok: true };
  });

async function loadRequest(admin: any, id: string) {
  const { data } = await admin
    .from("test_account_requests")
    .select("id, organization_id, status, full_name, email")
    .eq("id", id)
    .maybeSingle();
  if (!data) throw new Error("Solicitação não encontrada.");
  return data as { id: string; organization_id: string | null; status: string; full_name: string; email: string };
}

const approveInput = z.object({
  id: z.string().uuid(),
  days: z.number().int().min(0).max(3650).optional(),
  hours: z.number().int().min(0).max(1000).optional(),
  expiresAt: z.string().optional(),
  noExpiration: z.boolean().optional(),
});

export const approveTestRequest = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => approveInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const request = await loadRequest(supabaseAdmin, data.id);

    let expires: string | null = null;
    if (!data.noExpiration) {
      if (data.expiresAt) {
        expires = new Date(data.expiresAt).toISOString();
      } else {
        const ms = (data.days ?? 0) * 86400000 + (data.hours ?? 0) * 3600000;
        const { data: settings } = await supabaseAdmin
          .from("test_account_settings")
          .select("default_trial_days")
          .eq("id", true)
          .maybeSingle();
        const fallback = (settings?.default_trial_days ?? 30) * 86400000;
        expires = new Date(Date.now() + (ms > 0 ? ms : fallback)).toISOString();
      }
    }

    if (request.organization_id) {
      await supabaseAdmin
        .from("organizations")
        .update({
          account_type: "test",
          trial_status: "active",
          trial_started_at: new Date().toISOString(),
          trial_expires_at: expires,
        })
        .eq("id", request.organization_id);
    }
    await supabaseAdmin
      .from("test_account_requests")
      .update({ status: "active", decided_at: new Date().toISOString(), decided_by: userId })
      .eq("id", data.id);

    await logEvent(supabaseAdmin, {
      requestId: data.id,
      organizationId: request.organization_id,
      action: "conta aprovada",
      oldValue: request.status,
      newValue: expires ? `expira em ${expires}` : "sem expiração",
      userId,
    });
    return { ok: true };
  });

export const rejectTestRequest = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const request = await loadRequest(supabaseAdmin, data.id);

    if (request.organization_id) {
      await supabaseAdmin.from("organizations").update({ trial_status: "revoked" }).eq("id", request.organization_id);
    }
    await supabaseAdmin
      .from("test_account_requests")
      .update({ status: "rejected", decided_at: new Date().toISOString(), decided_by: userId })
      .eq("id", data.id);
    await logEvent(supabaseAdmin, {
      requestId: data.id,
      organizationId: request.organization_id,
      action: "conta recusada",
      oldValue: request.status,
      newValue: "rejected",
      userId,
    });
    return { ok: true };
  });

const statusInput = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "suspended", "revoked"]),
});

export const setTestAccountStatus = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => statusInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const request = await loadRequest(supabaseAdmin, data.id);

    if (request.organization_id) {
      await supabaseAdmin.from("organizations").update({ trial_status: data.status }).eq("id", request.organization_id);
    }
    await supabaseAdmin.from("test_account_requests").update({ status: data.status }).eq("id", data.id);

    const label =
      data.status === "suspended" ? "conta suspensa" : data.status === "revoked" ? "conta revogada" : "conta reativada";
    await logEvent(supabaseAdmin, {
      requestId: data.id,
      organizationId: request.organization_id,
      action: label,
      oldValue: request.status,
      newValue: data.status,
      userId,
    });
    return { ok: true };
  });

const trialInput = z.object({
  id: z.string().uuid(),
  deltaDays: z.number().int().min(-3650).max(3650).optional(),
  expiresAt: z.string().optional(),
  noExpiration: z.boolean().optional(),
});

/** Aumenta, reduz, define ou remove o prazo. Sempre calculado no servidor. */
export const updateTestTrial = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => trialInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context as unknown as Ctx;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const request = await loadRequest(supabaseAdmin, data.id);
    if (!request.organization_id) throw new Error("Esta solicitação ainda não possui workspace.");

    const { data: org } = await supabaseAdmin
      .from("organizations")
      .select("trial_expires_at, trial_status")
      .eq("id", request.organization_id)
      .maybeSingle();

    const previous = org?.trial_expires_at ? new Date(org.trial_expires_at) : null;
    let next: string | null = null;
    if (data.noExpiration) {
      next = null;
    } else if (data.expiresAt) {
      next = new Date(data.expiresAt).toISOString();
    } else if (data.deltaDays != null) {
      const base = previous && previous.getTime() > Date.now() ? previous.getTime() : Date.now();
      next = new Date(base + data.deltaDays * 86400000).toISOString();
    } else {
      throw new Error("Informe o novo prazo.");
    }

    // Reativa contas expiradas quando o novo prazo é futuro.
    const reactivate = next == null || new Date(next).getTime() > Date.now();
    const status =
      org?.trial_status === "suspended" || org?.trial_status === "revoked"
        ? org.trial_status
        : reactivate
          ? "active"
          : "expired";

    await supabaseAdmin
      .from("organizations")
      .update({ trial_expires_at: next, trial_status: status })
      .eq("id", request.organization_id);
    await supabaseAdmin.from("test_account_requests").update({ status }).eq("id", data.id);

    await logEvent(supabaseAdmin, {
      requestId: data.id,
      organizationId: request.organization_id,
      action: "prazo alterado",
      oldValue: previous ? previous.toISOString() : "sem expiração",
      newValue: next ?? "sem expiração",
      userId,
    });
    return { ok: true };
  });

export const getTestAccountHistory = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows } = await supabaseAdmin
      .from("test_account_events")
      .select("id, action, old_value, new_value, created_at")
      .eq("request_id", data.id)
      .order("created_at", { ascending: false });
    return (rows ?? []) as Array<{
      id: string;
      action: string;
      old_value: string | null;
      new_value: string | null;
      created_at: string;
    }>;
  });

/* ------------------------------------------------------------------ *
 * Fluxo público do convite
 * ------------------------------------------------------------------ */

async function findActiveInvite(admin: any, token: string) {
  const hash = await sha256(token);
  const { data } = await admin
    .from("test_invites")
    .select("id, status, max_signups, signup_count")
    .eq("token_hash", hash)
    .maybeSingle();
  return data as { id: string; status: string; max_signups: number; signup_count: number } | null;
}

export const checkTestInvite = createServerFn({ method: "GET" })
  .inputValidator((input) => z.object({ token: z.string().min(10).max(200) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const invite = await findActiveInvite(supabaseAdmin, data.token);
    if (!invite || invite.status !== "active") {
      return { valid: false, reason: "Este convite expirou ou foi revogado." };
    }
    if (invite.signup_count >= invite.max_signups) {
      return { valid: false, reason: "Este convite atingiu o limite de inscrições." };
    }
    return { valid: true, reason: null };
  });

const signupInput = z.object({
  token: z.string().min(10).max(200),
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  company: z.string().min(2).max(80),
});

export const requestTestAccount = createServerFn({ method: "POST" })
  .inputValidator((input) => signupInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const invite = await findActiveInvite(supabaseAdmin, data.token);
    if (!invite || invite.status !== "active") throw new Error("Este convite expirou ou foi revogado.");
    if (invite.signup_count >= invite.max_signups) throw new Error("Este convite atingiu o limite de inscrições.");

    const email = data.email.trim().toLowerCase();
    const { data: settings } = await supabaseAdmin
      .from("test_account_settings")
      .select("allow_multiple_per_email, max_accounts, require_approval, default_trial_days")
      .eq("id", true)
      .maybeSingle();

    if (settings?.allow_multiple_per_email !== true) {
      const { data: existing } = await supabaseAdmin
        .from("test_account_requests")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      if (existing) throw new Error("Já existe uma solicitação para este e-mail.");
    }

    // Limite global de contas de teste simultâneas (pendentes + ativas).
    const maxAccounts = (settings?.max_accounts ?? 10) as number;
    if (maxAccounts > 0) {
      const { count } = await supabaseAdmin
        .from("test_account_requests")
        .select("id", { count: "exact", head: true })
        .in("status", ["pending", "active"]);
      if ((count ?? 0) >= maxAccounts) {
        throw new Error("O limite de contas de teste simultâneas foi atingido. Fale com o administrador.");
      }
    }

    // Quando a aprovação manual está desativada, a conta já entra ativa com prazo padrão.
    const requireApproval = (settings?.require_approval ?? true) as boolean;
    const trialDays = (settings?.default_trial_days ?? 30) as number;


    const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.name },
    });
    if (authError || !created?.user) {
      throw new Error(authError?.message ?? "Não foi possível criar a conta.");
    }
    const newUserId = created.user.id;

    const { createOrganizationForUser } = await import("@/lib/org.server");
    const { orgId } = await createOrganizationForUser(newUserId, data.company, data.name, { setActive: true });

    const now = new Date();
    const autoExpires = new Date(now.getTime() + Math.max(1, trialDays) * 86400000).toISOString();

    await supabaseAdmin
      .from("organizations")
      .update(
        requireApproval
          ? { account_type: "test", trial_status: "pending", trial_invite_id: invite.id }
          : {
              account_type: "test",
              trial_status: "active",
              trial_invite_id: invite.id,
              trial_started_at: now.toISOString(),
              trial_expires_at: autoExpires,
            },
      )
      .eq("id", orgId);

    const { data: request } = await supabaseAdmin
      .from("test_account_requests")
      .insert({
        invite_id: invite.id,
        organization_id: orgId,
        user_id: newUserId,
        full_name: data.name,
        email,
        company: data.company,
        status: requireApproval ? "pending" : "active",
        ...(requireApproval ? {} : { decided_at: now.toISOString() }),
      })
      .select("id")
      .single();

    await supabaseAdmin
      .from("test_invites")
      .update({ signup_count: invite.signup_count + 1 })
      .eq("id", invite.id);

    await logEvent(supabaseAdmin, {
      requestId: request?.id ?? null,
      organizationId: orgId,
      action: requireApproval ? "solicitação enviada" : "conta liberada automaticamente",
      newValue: email,
    });

    return { ok: true, autoApproved: !requireApproval };

  });

/* ------------------------------------------------------------------ *
 * Estado do teste para o próprio usuário
 * ------------------------------------------------------------------ */

export const getMyTrialState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: profile } = await supabase
      .from("profiles")
      .select("organization_id")
      .eq("id", userId)
      .maybeSingle();
    if (!profile?.organization_id) return { isTest: false } as const;

    const { data: org } = await supabase
      .from("organizations")
      .select("account_type, trial_status, trial_expires_at")
      .eq("id", profile.organization_id)
      .maybeSingle();
    if (!org || org.account_type !== "test") return { isTest: false } as const;

    const expiresAt: string | null = org.trial_expires_at ?? null;
    const msLeft = expiresAt ? new Date(expiresAt).getTime() - Date.now() : null;
    const status: TrialStatus =
      org.trial_status === "active" && msLeft != null && msLeft <= 0 ? "expired" : (org.trial_status as TrialStatus);

    return {
      isTest: true as const,
      status,
      expiresAt,
      msLeft,
      blocked: status !== "active",
    };
  });
