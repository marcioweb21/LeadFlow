import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/platform-admin";

/**
 * Billing do Lead Flow (etapa 1: infraestrutura).
 *
 * Todas as funções aqui exigem administrador da plataforma — a verificação é
 * feita no servidor e reforçada por RLS no banco. Nenhuma chamada a gateway de
 * pagamento acontece nesta etapa.
 */

type Supa = { from: (table: string) => any };
type Ctx = { supabase: Supa; userId: string };

export const BILLING_INTERVALS = ["month", "quarter", "year"] as const;
export const SUBSCRIPTION_STATUSES = [
  "trialing",
  "active",
  "past_due",
  "grace_period",
  "suspended",
  "canceled",
  "expired",
] as const;
export const PAYMENT_STATUSES = [
  "pending",
  "confirmed",
  "received",
  "overdue",
  "refunded",
  "canceled",
  "failed",
] as const;

export const INTERVAL_LABEL: Record<string, string> = {
  month: "Mensal",
  quarter: "Trimestral",
  year: "Anual",
  monthly: "Mensal",
  quarterly: "Trimestral",
  yearly: "Anual",
};

export const SUBSCRIPTION_LABEL: Record<string, string> = {
  trial: "Trial",
  trialing: "Trial",
  active: "Ativa",
  past_due: "Em atraso",
  grace_period: "Em carência",
  suspended: "Suspensa",
  canceled: "Cancelada",
  expired: "Expirada",
};

export const PAYMENT_LABEL: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmado",
  received: "Recebido",
  overdue: "Atrasado",
  refunded: "Reembolsado",
  canceled: "Cancelado",
  failed: "Falhou",
};

export const WORKSPACE_STATUS_LABEL: Record<string, string> = {
  active: "Ativo",
  restricted: "Restrito",
  suspended: "Suspenso",
  canceled: "Cancelado",
  archived: "Arquivado",
};

/** Normaliza qualquer periodicidade em receita mensal. */
function toMonthly(amount: number | null, interval: string | null) {
  if (amount == null) return 0;
  if (interval === "year" || interval === "yearly") return amount / 12;
  if (interval === "quarter" || interval === "quarterly") return amount / 3;
  return amount;
}

async function audit(
  supabase: Supa,
  userId: string,
  action: string,
  resource: string,
  resourceId: string | null,
  before: unknown,
  after: unknown,
) {
  await supabase.from("billing_audit_log").insert({
    admin_user_id: userId,
    action,
    resource,
    resource_id: resourceId,
    data_before: before ?? null,
    data_after: after ?? null,
  });
}

/* ------------------------------- Visão geral ------------------------------ */

export const getBillingOverview = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const [{ data: subs }, { data: orgs }, { data: payments }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("id, organization_id, status, amount, billing_interval, billing_cycle, canceled_at, created_at"),
      supabase.from("organizations").select("id, status"),
      supabase.from("billing_payments").select("amount, status, paid_at, due_date, created_at"),
    ]);

    const subscriptions = (subs ?? []) as any[];
    const organizations = (orgs ?? []) as any[];
    const pays = (payments ?? []) as any[];

    const activeSubs = subscriptions.filter((s) => s.status === "active" || s.status === "trialing" || s.status === "trial");
    const mrr = activeSubs.reduce(
      (sum, s) => sum + toMonthly(Number(s.amount ?? 0), s.billing_interval ?? s.billing_cycle),
      0,
    );

    const now = new Date();
    const monthKey = (d: string) => d.slice(0, 7);
    const currentMonth = now.toISOString().slice(0, 7);
    const currentYear = now.toISOString().slice(0, 4);
    const settled = pays.filter((p) => (p.status === "received" || p.status === "confirmed") && p.paid_at);

    const revenueMonth = settled
      .filter((p) => monthKey(p.paid_at) === currentMonth)
      .reduce((s, p) => s + Number(p.amount ?? 0), 0);
    const revenueYear = settled
      .filter((p) => p.paid_at.slice(0, 4) === currentYear)
      .reduce((s, p) => s + Number(p.amount ?? 0), 0);

    // Série de 12 meses (receita recebida, novas assinaturas, cancelamentos).
    const months: { key: string; label: string; revenue: number; created: number; canceled: number }[] = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({
        key,
        label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""),
        revenue: settled.filter((p) => monthKey(p.paid_at) === key).reduce((s, p) => s + Number(p.amount ?? 0), 0),
        created: subscriptions.filter((s) => (s.created_at ?? "").slice(0, 7) === key).length,
        canceled: subscriptions.filter((s) => (s.canceled_at ?? "").slice(0, 7) === key).length,
      });
    }

    const byStatus = SUBSCRIPTION_STATUSES.map((status) => ({
      status,
      label: SUBSCRIPTION_LABEL[status]!,
      count: subscriptions.filter((s) => s.status === status || (status === "trialing" && s.status === "trial")).length,
    })).filter((row) => row.count > 0);

    return {
      mrr,
      arr: mrr * 12,
      revenueMonth,
      revenueYear,
      activeClients: organizations.filter((o) => o.status === "active").length,
      activeSubscriptions: subscriptions.filter((s) => s.status === "active").length,
      pastDue: subscriptions.filter((s) => s.status === "past_due").length,
      inGrace: subscriptions.filter((s) => s.status === "grace_period").length,
      suspendedWorkspaces: organizations.filter((o) => o.status === "suspended").length,
      restrictedWorkspaces: organizations.filter((o) => o.status === "restricted").length,
      canceled: subscriptions.filter((s) => s.status === "canceled").length,
      months,
      byStatus,
      hasData: subscriptions.length > 0 || pays.length > 0,
    };
  });

/* ------------------------------ Assinaturas ------------------------------- */

export const listBillingSubscriptions = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("subscriptions")
      .select(
        "id, organization_id, plan_id, status, amount, billing_interval, billing_cycle, started_at, current_period_start, current_period_end, next_billing_date, grace_period_until, canceled_at, provider, provider_customer_id, provider_subscription_id, organizations(id, name, slug, status, legal_name), plans(id, name, price, billing_interval)",
      )
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as any[] };
  });

const statusInput = z.object({
  subscriptionId: z.string().uuid(),
  status: z.enum(SUBSCRIPTION_STATUSES),
  workspaceStatus: z.enum(["active", "restricted", "suspended", "canceled"]).optional(),
});

/** Alteração manual de status (com auditoria). Não fala com gateway nenhum. */
export const setSubscriptionStatus = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => statusInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: before } = await supabase
      .from("subscriptions")
      .select("id, organization_id, status, grace_period_until")
      .eq("id", data.subscriptionId)
      .maybeSingle();
    if (!before) throw new Error("Assinatura não encontrada.");

    const patch: Record<string, unknown> = { status: data.status };
    if (data.status === "active") patch['grace_period_until'] = null;
    if (data.status === "canceled") patch['canceled_at'] = new Date().toISOString();

    const { error } = await supabase.from("subscriptions").update(patch).eq("id", data.subscriptionId);
    if (error) throw new Error(error.message);

    if (data.workspaceStatus) {
      const { error: orgError } = await supabase
        .from("organizations")
        .update({ status: data.workspaceStatus })
        .eq("id", before.organization_id);
      if (orgError) throw new Error(orgError.message);
    }

    await audit(supabase, userId, "subscription.status", "subscription", data.subscriptionId, before, {
      ...patch,
      workspaceStatus: data.workspaceStatus ?? null,
    });
    return { ok: true };
  });

/* --------------------------------- Planos --------------------------------- */

export const listBillingPlans = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const [{ data: plans, error }, { data: subs }] = await Promise.all([
      supabase
        .from("plans")
        .select("id, name, slug, description, price, billing_interval, billing_interval_count, active, display_order, features, limits")
        .order("display_order", { ascending: true }),
      supabase.from("subscriptions").select("plan_id"),
    ]);
    if (error) throw new Error(error.message);
    const counts = new Map<string, number>();
    for (const s of (subs ?? []) as any[]) {
      if (s.plan_id) counts.set(s.plan_id, (counts.get(s.plan_id) ?? 0) + 1);
    }
    return {
      rows: ((plans ?? []) as any[]).map((p) => ({ ...p, subscriptions: counts.get(p.id) ?? 0 })),
    };
  });

const planInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  billing_interval: z.enum(BILLING_INTERVALS),
  active: z.boolean(),
  display_order: z.number().int().min(0),
});

export const saveBillingPlan = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => planInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const cycle = { month: "monthly", quarter: "quarterly", year: "yearly" }[data.billing_interval];
    const payload = {
      name: data.name,
      description: data.description ?? null,
      price: data.price,
      billing_interval: data.billing_interval,
      billing_cycle: cycle,
      active: data.active,
      status: data.active ? "active" : "archived",
      display_order: data.display_order,
    };

    if (data.id) {
      const { data: before } = await supabase.from("plans").select("*").eq("id", data.id).maybeSingle();
      const { error } = await supabase.from("plans").update(payload).eq("id", data.id);
      if (error) throw new Error(error.message);
      await audit(supabase, userId, "plan.update", "plan", data.id, before, payload);
      return { ok: true };
    }

    const slug = data.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const { data: created, error } = await supabase
      .from("plans")
      .insert({ ...payload, slug: `${slug}-${Math.random().toString(36).slice(2, 6)}` })
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    await audit(supabase, userId, "plan.create", "plan", created?.id ?? null, null, payload);
    return { ok: true };
  });

export const deleteBillingPlan = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;

    const { data: before } = await supabase.from("plans").select("*").eq("id", data.id).maybeSingle();
    if (!before) return { ok: true, archived: false };

    // Assinaturas existentes continuam válidas: nunca removemos o plano usado por elas.
    const { count } = await supabase
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("plan_id", data.id);

    if ((count ?? 0) > 0) {
      const { error } = await supabase
        .from("plans")
        .update({ active: false, status: "archived" })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      await audit(supabase, userId, "plan.archive", "plan", data.id, before, { active: false, status: "archived" });
      return { ok: true, archived: true, subscriptions: count ?? 0 };
    }

    const { error } = await supabase.from("plans").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await audit(supabase, userId, "plan.delete", "plan", data.id, before, null);
    return { ok: true, archived: false };
  });

/* ------------------------------- Pagamentos ------------------------------- */

export const listBillingPayments = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("billing_payments")
      .select(
        "id, organization_id, subscription_id, plan_id, provider, provider_payment_id, amount, status, payment_method, due_date, paid_at, overdue_at, created_at, organizations(name), plans(name)",
      )
      .order("due_date", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as any[] };
  });

/* ------------------------------ Inadimplência ----------------------------- */

export const getDelinquency = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const [{ data: subs }, { data: pays }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select(
          "id, organization_id, status, amount, billing_interval, next_billing_date, grace_period_until, organizations(name, status)",
        )
        .in("status", ["past_due", "grace_period", "suspended"]),
      supabase.from("billing_payments").select("organization_id, amount, status, due_date").in("status", ["overdue", "pending"]),
    ]);

    const payments = (pays ?? []) as any[];
    const today = new Date();
    const rows = ((subs ?? []) as any[]).map((s) => {
      const open = payments
        .filter((p) => p.organization_id === s.organization_id && p.status === "overdue")
        .reduce((sum, p) => sum + Number(p.amount ?? 0), 0);
      const oldest = payments
        .filter((p) => p.organization_id === s.organization_id && p.due_date)
        .map((p) => p.due_date as string)
        .sort()[0];
      const daysLate = oldest ? Math.max(0, Math.floor((today.getTime() - new Date(oldest).getTime()) / 86400000)) : null;
      return {
        id: s.id,
        organizationId: s.organization_id,
        name: s.organizations?.name ?? "—",
        workspaceStatus: s.organizations?.status ?? null,
        subscriptionStatus: s.status,
        openAmount: open,
        dueDate: oldest ?? null,
        daysLate,
        graceUntil: s.grace_period_until ?? null,
      };
    });

    return {
      rows,
      totals: {
        late: rows.length,
        openAmount: rows.reduce((s, r) => s + r.openAmount, 0),
        inGrace: rows.filter((r) => r.subscriptionStatus === "grace_period").length,
        suspended: rows.filter((r) => r.workspaceStatus === "suspended").length,
      },
    };
  });

/* ----------------------------- Configurações ------------------------------ */

export const getBillingSettings = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase.from("billing_settings").select("*").maybeSingle();
    if (error) throw new Error(error.message);
    const providerReady = Boolean(process.env["ASAAS_API_KEY"] && process.env["ASAAS_WEBHOOK_TOKEN"]);
    return { settings: data, providerReady };
  });

const settingsInput = z.object({
  grace_period_days: z.number().int().min(0).max(90),
  suspend_after_days: z.number().int().min(0).max(365),
  allow_read_when_restricted: z.boolean(),
  allow_write_when_restricted: z.boolean(),
});

export const updateBillingSettings = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => settingsInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as Ctx;
    const { data: before } = await supabase.from("billing_settings").select("*").maybeSingle();
    const { error } = await supabase.from("billing_settings").update(data).eq("id", true);
    if (error) throw new Error(error.message);
    await audit(supabase, userId, "settings.update", "billing_settings", null, before, data);
    return { ok: true };
  });
