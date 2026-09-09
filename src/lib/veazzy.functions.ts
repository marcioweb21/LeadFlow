import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform-admin";

/**
 * Clientes Veazzy — acessos oficiais fornecidos pela Veazzy.
 *
 * Não são contas de teste: não expiram silenciosamente e não usam a linguagem
 * de trial. Toda a leitura e escrita é restrita à administração da plataforma.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

export type VeazzyClientRow = {
  id: string;
  organizationId: string | null;
  workspaceName: string | null;
  companyName: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  segment: string | null;
  accessType: string;
  status: string;
  startedAt: string;
  expiresAt: string | null;
  notes: string | null;
  createdAt: string;
};

function derivedStatus(status: string, expiresAt: string | null): string {
  if (status === "active" && expiresAt && new Date(expiresAt).getTime() <= Date.now()) return "expired";
  return status;
}

/** Lista os clientes Veazzy com indicadores para o painel administrativo. */
export const listVeazzyClients = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("veazzy_clients")
      .select(
        "id, organization_id, company_name, contact_name, email, phone, segment, access_type, status, started_at, expires_at, notes, created_at, organizations(name)",
      )
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const rows: VeazzyClientRow[] = ((data ?? []) as any[]).map((r) => ({
      id: r.id,
      organizationId: r.organization_id,
      workspaceName: r.organizations?.name ?? null,
      companyName: r.company_name,
      contactName: r.contact_name,
      email: r.email,
      phone: r.phone,
      segment: r.segment,
      accessType: r.access_type,
      status: derivedStatus(r.status, r.expires_at),
      startedAt: r.started_at,
      expiresAt: r.expires_at,
      notes: r.notes,
      createdAt: r.created_at,
    }));

    return {
      rows,
      stats: {
        total: rows.length,
        active: rows.filter((r) => r.status === "active").length,
        suspended: rows.filter((r) => r.status === "suspended").length,
        expired: rows.filter((r) => r.status === "expired").length,
      },
    };
  });

/** Workspaces disponíveis para vincular a um cliente Veazzy. */
export const listWorkspacesForVeazzy = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("organizations")
      .select("id, name, workspace_type, is_veazzy_client, account_type")
      .order("name");
    if (error) throw new Error(error.message);
    return ((data ?? []) as any[]).map((o) => ({
      id: o.id as string,
      name: o.name as string,
      workspaceType: (o.workspace_type ?? "agency") as string,
      isVeazzyClient: Boolean(o.is_veazzy_client),
      accountType: (o.account_type ?? "regular") as string,
    }));
  });

const createInput = z.object({
  companyName: z.string().min(2),
  contactName: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  segment: z.string().optional(),
  organizationId: z.string().uuid().optional(),
  accessType: z.string().default("official"),
  status: z.enum(["active", "suspended", "expired", "cancelled"]).default("active"),
  startedAt: z.string().optional(),
  expiresAt: z.string().optional().or(z.literal("")),
  notes: z.string().optional(),
});

/**
 * Cria o registro do cliente Veazzy e, quando um workspace é informado,
 * converte esse workspace para a experiência Business e marca a conta.
 */
export const createVeazzyClient = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => createInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const expiresAt = data.expiresAt ? new Date(data.expiresAt).toISOString() : null;
    const startedAt = data.startedAt ? new Date(data.startedAt).toISOString() : new Date().toISOString();

    const { data: row, error } = await supabase
      .from("veazzy_clients")
      .insert({
        organization_id: data.organizationId ?? null,
        company_name: data.companyName.trim(),
        contact_name: data.contactName?.trim() || null,
        email: data.email?.trim().toLowerCase() || null,
        phone: data.phone?.trim() || null,
        segment: data.segment || null,
        access_type: data.accessType || "official",
        status: data.status,
        started_at: startedAt,
        expires_at: expiresAt,
        notes: data.notes?.trim() || null,
        created_by: userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    if (data.organizationId) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: orgError } = await supabaseAdmin
        .from("organizations")
        .update({
          workspace_type: "business",
          is_veazzy_client: true,
          segment: data.segment || null,
          veazzy_access_started_at: startedAt,
          veazzy_access_expires_at: expiresAt,
          veazzy_notes: data.notes?.trim() || null,
        })
        .eq("id", data.organizationId);
      if (orgError) throw new Error(orgError.message);
    }

    return { id: row.id as string };
  });

const updateInput = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "suspended", "expired", "cancelled"]).optional(),
  expiresAt: z.string().nullable().optional(),
  notes: z.string().optional(),
  segment: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
});

/** Atualiza situação, prazo e dados do acesso oficial. */
export const updateVeazzyClient = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => updateInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const patch: Record<string, unknown> = {};
    if (data.status) patch["status"] = data.status;
    if (data.expiresAt !== undefined) patch["expires_at"] = data.expiresAt ? new Date(data.expiresAt).toISOString() : null;
    if (data.notes !== undefined) patch["notes"] = data.notes.trim() || null;
    if (data.segment !== undefined) patch["segment"] = data.segment || null;
    if (data.contactName !== undefined) patch["contact_name"] = data.contactName.trim() || null;
    if (data.phone !== undefined) patch["phone"] = data.phone.trim() || null;

    const { data: row, error } = await supabase
      .from("veazzy_clients")
      .update(patch)
      .eq("id", data.id)
      .select("organization_id, expires_at")
      .single();
    if (error) throw new Error(error.message);

    if (row?.organization_id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("organizations")
        .update({
          veazzy_access_expires_at: row.expires_at,
          ...(data.segment !== undefined ? { segment: data.segment || null } : {}),
        })
        .eq("id", row.organization_id);
    }

    return { ok: true };
  });

/** Remove o registro e desfaz a marcação no workspace vinculado. */
export const removeVeazzyClient = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data: row } = await supabase
      .from("veazzy_clients")
      .select("organization_id")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await supabase.from("veazzy_clients").delete().eq("id", data.id);
    if (error) throw new Error(error.message);

    if (row?.organization_id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("organizations")
        .update({ is_veazzy_client: false, veazzy_access_expires_at: null })
        .eq("id", row.organization_id);
    }
    return { ok: true };
  });

/** Alterna o tipo do workspace (Agency ↔ Business) pelo painel administrativo. */
export const setWorkspaceType = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) =>
    z.object({ organizationId: z.string().uuid(), type: z.enum(["agency", "business"]) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("organizations")
      .update({ workspace_type: data.type })
      .eq("id", data.organizationId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
