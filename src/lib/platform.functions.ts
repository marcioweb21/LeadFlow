import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requirePlatformAdmin, isPlatformAdmin } from "@/lib/platform-admin";

type Supa = {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
};
type Ctx = { supabase: Supa; userId: string };

/** Usado pelo frontend apenas para mostrar/esconder o atalho de /admin. */
export const amIPlatformAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    return { platformAdmin: await isPlatformAdmin(supabase) };
  });

export const PERIODS = ["today", "7d", "30d", "90d", "12m", "custom"] as const;
export type PeriodKey = (typeof PERIODS)[number];

const rangeInput = z.object({
  period: z.enum(PERIODS).default("30d"),
  from: z.string().optional(),
  to: z.string().optional(),
});

function resolveRange(input: z.infer<typeof rangeInput>) {
  const to = input.to ? new Date(input.to) : new Date();
  if (input.period === "custom" && input.from) return { from: new Date(input.from), to };
  const days = { today: 1, "7d": 7, "30d": 30, "90d": 90, "12m": 365, custom: 30 }[input.period];
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
  return { from, to };
}

type WorkspaceRow = {
  id: string;
  name: string;
  slug: string | null;
  status: string | null;
  created_at: string;
};

type SubscriptionRow = {
  organization_id: string;
  status: string;
  billing_cycle: string;
  amount: number | null;
  plan_id: string | null;
  trial_ends_at: string | null;
  current_period_end: string | null;
};

/** Normaliza qualquer ciclo de cobrança para receita mensal. */
function monthlyAmount(row: { amount: number | null; billing_cycle: string }) {
  if (row.amount == null) return null;
  if (row.billing_cycle === "yearly") return row.amount / 12;
  if (row.billing_cycle === "quarterly") return row.amount / 3;
  return row.amount;
}

async function loadBase(supabase: Supa) {
  const [{ data: orgs }, { data: subs }, { data: plans }, { data: members }, { data: leads }] = await Promise.all([
    supabase.from("organizations").select("id, name, slug, status, created_at"),
    supabase
      .from("subscriptions")
      .select("organization_id, status, billing_cycle, amount, plan_id, trial_ends_at, current_period_end"),
    supabase.from("plans").select("id, name, price, billing_cycle, status"),
    supabase.from("workspace_members").select("organization_id, user_id, role, status"),
    supabase.from("leads").select("id, organization_id, created_at"),
  ]);

  return {
    orgs: (orgs ?? []) as WorkspaceRow[],
    subs: (subs ?? []) as SubscriptionRow[],
    plans: (plans ?? []) as Array<{ id: string; name: string; price: number; billing_cycle: string; status: string }>,
    members: (members ?? []) as Array<{ organization_id: string; user_id: string; role: string; status: string }>,
    leads: (leads ?? []) as Array<{ id: string; organization_id: string; created_at: string }>,
  };
}

/** Visão geral da plataforma. Nenhum valor é inventado. */
export const getPlatformOverview = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => rangeInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { from, to } = resolveRange(data);
    const base = await loadBase(supabase);

    const subByOrg = new Map(base.subs.map((s) => [s.organization_id, s]));
    const statusOf = (orgId: string) => subByOrg.get(orgId)?.status ?? "trial";

    const inRange = (iso: string) => {
      const t = new Date(iso).getTime();
      return t >= from.getTime() && t <= to.getTime();
    };

    const paying = base.subs.filter((s) => s.status === "active");
    const monthlyValues = paying.map(monthlyAmount).filter((v): v is number => v != null);
    const mrr = monthlyValues.length > 0 ? monthlyValues.reduce((a, b) => a + b, 0) : null;
    const canceled = base.orgs.filter((o) => statusOf(o.id) === "canceled").length;

    const newInRange = base.orgs.filter((o) => inRange(o.created_at)).length;
    const activeCount = base.orgs.filter((o) => statusOf(o.id) === "active").length;
    const churn =
      base.orgs.length > 0 && canceled + activeCount > 0 ? (canceled / (canceled + activeCount)) * 100 : null;

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      totals: {
        clients: base.orgs.length,
        active: activeCount,
        trial: base.orgs.filter((o) => statusOf(o.id) === "trial").length,
        pastDue: base.orgs.filter((o) => statusOf(o.id) === "past_due").length,
        canceled,
        workspaces: base.orgs.length,
        newClients: newInRange,
        newLeads: base.leads.filter((l) => inRange(l.created_at)).length,
      },
      revenue: {
        mrr,
        arr: mrr == null ? null : mrr * 12,
        averageTicket: monthlyValues.length > 0 ? mrr! / monthlyValues.length : null,
        churnRate: churn,
      },
      series: buildMonthlySeries(base.orgs, from, to),
    };
  });

function buildMonthlySeries(orgs: WorkspaceRow[], from: Date, to: Date) {
  const months: Array<{ month: string; newClients: number }> = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      month: key,
      newClients: orgs.filter((o) => o.created_at.slice(0, 7) === key).length,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return months;
}

/** Lista de clientes/workspaces com métricas reais por workspace. */
export const listPlatformClients = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const base = await loadBase(supabase);

    const ownerIds = base.members.filter((m) => m.role === "owner" && m.status === "active").map((m) => m.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", ownerIds.length > 0 ? ownerIds : ["00000000-0000-0000-0000-000000000000"]);

    const profileById = new Map(
      ((profiles ?? []) as Array<{ id: string; full_name: string | null; email: string | null }>).map((p) => [p.id, p]),
    );
    const subByOrg = new Map(base.subs.map((s) => [s.organization_id, s]));
    const planById = new Map(base.plans.map((p) => [p.id, p]));

    return base.orgs
      .map((org) => {
        const owner = base.members.find(
          (m) => m.organization_id === org.id && m.role === "owner" && m.status === "active",
        );
        const profile = owner ? profileById.get(owner.user_id) : undefined;
        const sub = subByOrg.get(org.id);
        return {
          id: org.id,
          name: org.name,
          slug: org.slug,
          createdAt: org.created_at,
          ownerName: profile?.full_name ?? null,
          ownerEmail: profile?.email ?? null,
          plan: sub?.plan_id ? (planById.get(sub.plan_id)?.name ?? null) : null,
          status: sub?.status ?? "trial",
          trialEndsAt: sub?.trial_ends_at ?? null,
          nextCharge: sub?.current_period_end ?? null,
          mrr: sub ? monthlyAmount(sub) : null,
          users: base.members.filter((m) => m.organization_id === org.id && m.status === "active").length,
          leads: base.leads.filter((l) => l.organization_id === org.id).length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });

/** Planos cadastrados. */
export const listPlans = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const { data, error } = await supabase
      .from("plans")
      .select("id, name, description, price, currency, billing_cycle, limits, status, created_at")
      .order("price");
    if (error) throw new Error(error.message);
    return (data ?? []) as Array<{
      id: string;
      name: string;
      description: string | null;
      price: number;
      currency: string;
      billing_cycle: string;
      status: string;
    }>;
  });

const planInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(60),
  description: z.string().max(280).optional(),
  price: z.number().min(0),
  billing_cycle: z.enum(["monthly", "quarterly", "yearly"]).default("monthly"),
  status: z.enum(["active", "archived"]).default("active"),
});

export const savePlan = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => planInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const payload = {
      name: data.name,
      description: data.description ?? null,
      price: data.price,
      billing_cycle: data.billing_cycle,
      status: data.status,
    };
    const query = data.id
      ? supabase.from("plans").update(payload).eq("id", data.id)
      : supabase.from("plans").insert(payload);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const subscriptionInput = z.object({
  organizationId: z.string().uuid(),
  planId: z.string().uuid().nullable().optional(),
  status: z.enum(["trial", "active", "past_due", "suspended", "canceled"]),
  billingCycle: z.enum(["monthly", "quarterly", "yearly"]).default("monthly"),
  amount: z.number().min(0).nullable().optional(),
  currentPeriodEnd: z.string().nullable().optional(),
});

/** Atualiza a assinatura de um workspace (uso exclusivo da plataforma). */
export const saveSubscription = createServerFn({ method: "POST" })
  .middleware([requirePlatformAdmin])
  .inputValidator((input) => subscriptionInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context as unknown as Ctx;
    const { error } = await supabase.from("subscriptions").upsert(
      {
        organization_id: data.organizationId,
        plan_id: data.planId ?? null,
        status: data.status,
        billing_cycle: data.billingCycle,
        amount: data.amount ?? null,
        current_period_end: data.currentPeriodEnd ?? null,
        canceled_at: data.status === "canceled" ? new Date().toISOString() : null,
      },
      { onConflict: "organization_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Números do financeiro da plataforma, calculados a partir das assinaturas reais. */
export const getPlatformFinance = createServerFn({ method: "GET" })
  .middleware([requirePlatformAdmin])
  .handler(async ({ context }) => {
    const { supabase } = context as unknown as Ctx;
    const base = await loadBase(supabase);
    const planById = new Map(base.plans.map((p) => [p.id, p]));

    const active = base.subs.filter((s) => s.status === "active");
    const values = active.map(monthlyAmount).filter((v): v is number => v != null);
    const mrr = values.length > 0 ? values.reduce((a, b) => a + b, 0) : null;

    const byPlan = new Map<string, number>();
    for (const sub of active) {
      const name = sub.plan_id ? (planById.get(sub.plan_id)?.name ?? "Sem plano") : "Sem plano";
      const value = monthlyAmount(sub);
      if (value == null) continue;
      byPlan.set(name, (byPlan.get(name) ?? 0) + value);
    }

    return {
      mrr,
      arr: mrr == null ? null : mrr * 12,
      averageTicket: values.length > 0 ? mrr! / values.length : null,
      pastDue: base.subs.filter((s) => s.status === "past_due").length,
      canceled: base.subs.filter((s) => s.status === "canceled").length,
      revenueByPlan: Array.from(byPlan, ([name, value]) => ({ name, value })),
      hasData: values.length > 0,
    };
  });
