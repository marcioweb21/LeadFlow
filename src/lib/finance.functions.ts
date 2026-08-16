import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const periodInput = z.object({
  period: z.string().default("this_month"),
  from: z.string().optional(),
  to: z.string().optional(),
});

async function orgIdOf(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Organização não encontrada");
  return data.organization_id as string;
}

/** Financeiro/gestão são áreas sensíveis: exige papel de liderança no backend, não só na UI. */
async function requireLeadership(supabase: any, userId: string) {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  const roles = (data ?? []).map((r: any) => r.role);
  if (!roles.some((r: string) => ["admin", "manager"].includes(r))) throw new Error("Acesso restrito a administradores e gestores");
  return roles as string[];
}

/* ----------------------------- Visão do Negócio ----------------------------- */

export const getBusinessOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => periodInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { buildBusinessOverview } = await import("@/lib/finance/reports.server");
    return buildBusinessOverview(context.supabase, orgId, data);
  });

export const getRiskRevenue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => periodInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { buildRiskRevenue } = await import("@/lib/finance/reports.server");
    return buildRiskRevenue(context.supabase, orgId, data);
  });

export const getPeopleManagement = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => periodInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { buildPeople } = await import("@/lib/finance/reports.server");
    return buildPeople(context.supabase, orgId, data);
  });

export const getSosBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => periodInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { buildSos } = await import("@/lib/finance/reports.server");
    return buildSos(context.supabase, orgId, data);
  });

export const getFinanceModule = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => periodInput.extend({ module: z.string().default("overview") }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { buildFinanceModule } = await import("@/lib/finance/reports.server");
    return buildFinanceModule(context.supabase, orgId, data.module, data);
  });

/* ----------------------------- Lançamentos ----------------------------- */

const entrySchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["income", "expense"]).default("income"),
  description: z.string().min(2),
  clientId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  serviceId: z.string().uuid().nullable().optional(),
  categoryId: z.string().uuid().nullable().optional(),
  ownerId: z.string().uuid().nullable().optional(),
  amount: z.number().nonnegative(),
  competenceDate: z.string(),
  dueDate: z.string().nullable().optional(),
  paidAt: z.string().nullable().optional(),
  status: z.enum(["awaiting_approval", "pending", "paid", "cancelled"]).default("pending"),
  isRecurring: z.boolean().default(false),
  recurrence: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const saveFinanceEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => entrySchema.parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const payload = {
      organization_id: orgId,
      type: data.type,
      description: data.description,
      client_id: data.clientId ?? null,
      project_id: data.projectId ?? null,
      service_id: data.serviceId ?? null,
      category_id: data.categoryId ?? null,
      owner_id: data.ownerId ?? null,
      amount: data.amount,
      competence_date: data.competenceDate,
      due_date: data.dueDate ?? null,
      paid_at: data.status === "paid" ? (data.paidAt ?? new Date().toISOString().slice(0, 10)) : null,
      status: data.status,
      is_recurring: data.isRecurring,
      recurrence: data.isRecurring ? (data.recurrence ?? "monthly") : null,
      notes: data.notes ?? null,
      created_by: context.userId,
    };
    if (data.id) {
      const { error } = await context.supabase.from("finance_entries").update(payload).eq("id", data.id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase.from("finance_entries").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return created;
  });

export const setFinanceEntryStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid(), status: z.enum(["awaiting_approval", "pending", "paid", "cancelled"]), paidAt: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const patch: Record<string, unknown> = {
      status: data.status,
      paid_at: data.status === "paid" ? (data.paidAt ?? new Date().toISOString().slice(0, 10)) : null,
    };
    if (data.status !== "awaiting_approval") {
      patch["approved_by"] = context.userId;
      patch["approved_at"] = new Date().toISOString();
    }
    const { error } = await context.supabase.from("finance_entries").update(patch).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteFinanceEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { error } = await context.supabase.from("finance_entries").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listFinanceMeta = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const [categories, clients, projects, team] = await Promise.all([
      context.supabase.from("finance_categories").select("id, name, kind, color").eq("organization_id", orgId).order("name"),
      context.supabase.from("clients").select("id, name, company").eq("organization_id", orgId).is("archived_at", null).order("name"),
      context.supabase.from("projects").select("id, name, client_id").eq("organization_id", orgId).is("archived_at", null).order("name"),
      context.supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    ]);
    return {
      categories: categories.data ?? [],
      clients: clients.data ?? [],
      projects: projects.data ?? [],
      team: team.data ?? [],
    };
  });

export const saveFinanceCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid().optional(), name: z.string().min(2), kind: z.enum(["income", "expense"]), color: z.string().default("#64748b") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const payload = { organization_id: orgId, name: data.name, kind: data.kind, color: data.color };
    if (data.id) {
      const { error } = await context.supabase.from("finance_categories").update(payload).eq("id", data.id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase.from("finance_categories").insert(payload).select("id").single();
    if (error) throw new Error(error.message);
    return created;
  });

/* ----------------------------- Metas ----------------------------- */

export const saveFinanceGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        month: z.string(),
        revenueGoal: z.number().nullable().optional(),
        mrrGoal: z.number().nullable().optional(),
        newClientsGoal: z.number().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const { error } = await context.supabase.from("finance_goals").upsert(
      {
        organization_id: orgId,
        month: data.month,
        revenue_goal: data.revenueGoal ?? null,
        mrr_goal: data.mrrGoal ?? null,
        new_clients_goal: data.newClientsGoal ?? null,
      },
      { onConflict: "organization_id,month" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ----------------------------- Encerramento de cliente ----------------------------- */

export const endClientContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        clientId: z.string().uuid(),
        endType: z.enum(["cancelado", "concluido"]).default("cancelado"),
        reason: z.string().min(2),
        notes: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const orgId = await orgIdOf(context.supabase, context.userId);
    await requireLeadership(context.supabase, context.userId);
    const endedAt = new Date().toISOString();
    const { error } = await context.supabase
      .from("clients")
      .update({ status: "encerrado", ended_at: endedAt, end_type: data.endType, churn_reason: data.reason, churn_notes: data.notes ?? null })
      .eq("id", data.clientId)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);

    // Encerra a recorrência futura sem apagar o histórico de pagamentos.
    await context.supabase
      .from("client_services")
      .update({ status: "encerrado", ended_at: endedAt })
      .eq("client_id", data.clientId)
      .eq("organization_id", orgId)
      .is("ended_at", null);
    await context.supabase
      .from("finance_entries")
      .update({ recurrence_ended_at: endedAt.slice(0, 10) })
      .eq("client_id", data.clientId)
      .eq("organization_id", orgId)
      .eq("is_recurring", true)
      .is("recurrence_ended_at", null);

    await context.supabase.from("activities").insert({
      organization_id: orgId,
      client_id: data.clientId,
      actor_id: context.userId,
      type: data.endType === "cancelado" ? "client_churned" : "client_completed",
      title: data.endType === "cancelado" ? "Cliente encerrado (churn)" : "Contrato concluído",
      description: data.reason,
    });
    return { ok: true };
  });
