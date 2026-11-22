import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  MODULES,
  MODULE_PERMISSIONS,
  requireAnyModule,
  requireModule,
  workspacePermissions,
} from "@/lib/access-control";

/**
 * Módulo de GESTÃO (fundação ERP).
 * Todas as leituras/escritas usam o client autenticado do contexto, portanto o
 * isolamento por workspace é garantido pelas policies de RLS — nunca pelo frontend.
 */

type Supa = { from: (t: string) => any; rpc: (f: string, a?: unknown) => any };

export type PersonRow = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  department: string | null;
  employment_type: string | null;
  status: string | null;
  admission_date: string | null;
  termination_date: string | null;
  manager_id: string | null;
  birth_date: string | null;
  monthlyCost: number | null;
};

export type SosAlert = {
  id: string;
  severity: string;
  title: string;
  description: string | null;
  entity_type: string | null;
  entity_id: string | null;
  status: string;
  recommended_action: string | null;
  created_at: string;
};

export type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  type: string;
  default_price: number | null;
  active: boolean;
};

export type CostCenterRow = { id: string; name: string; description: string | null; active: boolean };

export type ContractRow = {
  id: string;
  client_id: string;
  service_id: string | null;
  contract_number: string | null;
  status: string;
  start_date: string;
  end_date: string | null;
  billing_type: string;
  amount: number;
  billing_day: number | null;
  payment_method: string | null;
  clientName: string;
  serviceName: string;
};

export type AuditEvent = {
  id: string;
  entity_type: string;
  entity_id: string | null;
  event_type: string;
  description: string | null;
  created_at: string;
  user_id: string | null;
};

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

const periodInput = z
  .object({ from: z.string().optional(), to: z.string().optional() })
  .default({});

function resolvePeriod(from?: string, to?: string) {
  const now = new Date();
  const start = from ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const end = to ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  return { start, end };
}

const monthKey = (iso: string) => iso.slice(0, 7);

/** Permissões efetivas do usuário no workspace ativo. */
export const getMyPermissions = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const [{ data: membership }, { data: roles }] = await Promise.all([
      supabase
        .from("workspace_members")
        .select("role")
        .eq("organization_id", orgId)
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("organization_id", orgId).eq("user_id", userId),
    ]);
    const workspaceRole = (membership?.role as string) ?? null;
    const roleNames: string[] = (roles ?? []).map((r: { role: string }) => r.role);
    if (workspaceRole === "owner" || workspaceRole === "admin") {
      return { workspaceRole, roles: roleNames, permissions: ["*"] };
    }
    // Mesma regra do banco (has_permission): permissões do workspace pelo papel,
    // ajustadas pelas exceções individuais de cada área.
    const [perms, { data: overrideRows }] = await Promise.all([
      workspacePermissions(supabase, orgId),
      supabase.from("user_module_access").select("module, enabled").eq("organization_id", orgId).eq("user_id", userId),
    ]);
    const set = new Set(perms.filter((p) => roleNames.includes(p.role)).map((p) => p.permission));
    if (set.has("*")) {
      set.delete("*");
      for (const m of MODULES) for (const perm of [`module.${m.key}`, ...MODULE_PERMISSIONS[m.key]]) set.add(perm);
    }
    for (const o of (overrideRows ?? []) as { module: string; enabled: boolean }[]) {
      const mod = MODULES.find((m) => m.key === o.module);
      if (!mod) continue;
      const modulePerms = [`module.${mod.key}`, ...MODULE_PERMISSIONS[mod.key]];
      for (const perm of modulePerms) {
        if (o.enabled) set.add(perm);
        else set.delete(perm);
      }
    }
    return { workspaceRole, roles: roleNames, permissions: Array.from(set) };
  });

/** Dashboard executivo: todos os números vêm de dados reais do workspace. */
export const getBusinessOverview = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .inputValidator((input) => periodInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { start, end } = resolvePeriod(data.from, data.to);
    const today = new Date().toISOString().slice(0, 10);
    const historyStart = new Date(Date.UTC(new Date(start).getUTCFullYear() - 1, new Date(start).getUTCMonth(), 1))
      .toISOString()
      .slice(0, 10);

    const [{ data: entries }, { data: history }, { data: clients }, { data: contracts }, { data: services }] =
      await Promise.all([
        supabase
          .from("finance_entries")
          .select("id, type, amount, status, due_date, paid_at, competence_date, client_id, service_id, contract_id")
          .eq("organization_id", orgId)
          .gte("competence_date", start)
          .lte("competence_date", end),
        supabase
          .from("finance_entries")
          .select("type, amount, status, competence_date")
          .eq("organization_id", orgId)
          .gte("competence_date", historyStart)
          .lte("competence_date", end),
        supabase
          .from("clients")
          .select("id, name, status, started_at, ended_at, created_at")
          .eq("organization_id", orgId),
        supabase
          .from("contracts")
          .select("id, client_id, service_id, status, amount, billing_type, end_date")
          .eq("organization_id", orgId),
        supabase.from("services").select("id, name").eq("organization_id", orgId),
      ]);

    const rows = entries ?? [];
    const income = rows.filter((e: any) => e.type === "income");
    const expenses = rows.filter((e: any) => e.type === "expense");
    const sum = (list: any[]) => list.reduce((acc, e) => acc + Number(e.amount ?? 0), 0);

    const revenue = sum(income);
    const received = sum(income.filter((e: any) => e.status === "paid"));
    const open = sum(income.filter((e: any) => e.status !== "paid" && e.status !== "cancelled"));
    const overdue = sum(
      income.filter((e: any) => e.status !== "paid" && e.status !== "cancelled" && e.due_date && e.due_date < today),
    );
    const expenseTotal = sum(expenses);
    const profit = revenue - expenseTotal;

    const monthlyFactor: Record<string, number> = {
      monthly: 1,
      quarterly: 1 / 3,
      semiannual: 1 / 6,
      annual: 1 / 12,
      one_off: 0,
    };
    const activeContracts = (contracts ?? []).filter((c: any) => c.status === "active");
    const mrr = activeContracts.reduce(
      (acc: number, c: any) => acc + Number(c.amount ?? 0) * (monthlyFactor[c.billing_type as string] ?? 0),
      0,
    );

    const clientRows = clients ?? [];
    const activeClients = clientRows.filter((c: any) => c.status === "active").length;
    const newClients = clientRows.filter((c: any) => (c.started_at ?? c.created_at)?.slice(0, 10) >= start).length;
    const lostClients = clientRows.filter((c: any) => c.ended_at && c.ended_at.slice(0, 10) >= start).length;
    const churnRate = activeClients + lostClients > 0 ? (lostClients / (activeClients + lostClients)) * 100 : 0;
    const ticket = activeClients > 0 ? mrr / activeClients : 0;

    // LTV simples: ticket médio dividido pela taxa de churn mensal (fallback: ticket x 12).
    const ltv = churnRate > 0 ? ticket / (churnRate / 100) : ticket * 12;

    // CAC: despesas de marketing/comercial do período divididas por novos clientes.
    const cac = newClients > 0 ? expenseTotal / newClients : 0;

    // Receita em risco: vencidos + contratos que terminam em até 30 dias.
    const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const contractsAtRisk = (contracts ?? []).filter(
      (c: any) =>
        c.status === "delinquent" ||
        (c.status === "active" && c.end_date && c.end_date <= in30 && c.end_date >= today),
    );
    const revenueAtRisk = overdue + contractsAtRisk.reduce((a: number, c: any) => a + Number(c.amount ?? 0), 0);

    // Séries mensais
    const byMonth = new Map<string, { month: string; revenue: number; expense: number; profit: number }>();
    for (const e of history ?? []) {
      const key = monthKey(String(e.competence_date));
      const cur = byMonth.get(key) ?? { month: key, revenue: 0, expense: 0, profit: 0 };
      if (e.type === "income") cur.revenue += Number(e.amount ?? 0);
      else cur.expense += Number(e.amount ?? 0);
      cur.profit = cur.revenue - cur.expense;
      byMonth.set(key, cur);
    }
    const series = Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));

    const clientNames = new Map(clientRows.map((c: any) => [c.id, c.name]));
    const serviceNames = new Map((services ?? []).map((s: any) => [s.id, s.name]));
    const group = (key: "client_id" | "service_id", names: Map<string, string>) => {
      const acc = new Map<string, number>();
      for (const e of income) {
        const id = e[key] as string | null;
        const label = (id && names.get(id)) || "Sem vínculo";
        acc.set(label, (acc.get(label) ?? 0) + Number(e.amount ?? 0));
      }
      return Array.from(acc, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8);
    };

    const clientSeries = new Map<string, { month: string; novos: number; perdidos: number }>();
    for (const c of clientRows) {
      const created = (c.started_at ?? c.created_at)?.slice(0, 7);
      if (created) {
        const cur = clientSeries.get(created) ?? { month: created, novos: 0, perdidos: 0 };
        cur.novos += 1;
        clientSeries.set(created, cur);
      }
      if (c.ended_at) {
        const key = c.ended_at.slice(0, 7);
        const cur = clientSeries.get(key) ?? { month: key, novos: 0, perdidos: 0 };
        cur.perdidos += 1;
        clientSeries.set(key, cur);
      }
    }

    return {
      period: { start, end },
      kpis: {
        revenue,
        mrr,
        arr: mrr * 12,
        received,
        open,
        revenueAtRisk,
        expenses: expenseTotal,
        profit,
        margin: revenue > 0 ? (profit / revenue) * 100 : 0,
        activeClients,
        newClients,
        lostClients,
        churnRate,
        ticket,
        ltv,
        cac,
      },
      series,
      clientsSeries: Array.from(clientSeries.values()).sort((a, b) => a.month.localeCompare(b.month)),
      revenueByService: group("service_id", serviceNames as Map<string, string>),
      revenueByClient: group("client_id", clientNames as Map<string, string>),
      hasData: rows.length > 0 || clientRows.length > 0 || (contracts ?? []).length > 0,
    };
  });

/** Receita em risco consolidada (vencidos, inadimplentes e renovações próximas). */
export const listRevenueAtRisk = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const today = new Date().toISOString().slice(0, 10);
    const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

    const [{ data: overdue }, { data: contracts }, { data: clients }, { data: profiles }] = await Promise.all([
      supabase
        .from("finance_entries")
        .select("id, amount, due_date, client_id, contract_id, owner_id, description")
        .eq("organization_id", orgId)
        .eq("type", "income")
        .in("status", ["pending", "overdue"])
        .lt("due_date", today),
      supabase
        .from("contracts")
        .select("id, client_id, amount, end_date, status, owner_id")
        .eq("organization_id", orgId)
        .in("status", ["active", "delinquent", "paused"]),
      supabase.from("clients").select("id, name, status").eq("organization_id", orgId),
      supabase.from("profiles").select("id, full_name, email"),
    ]);

    const clientName = new Map((clients ?? []).map((c: any) => [c.id, c.name]));
    const ownerName = new Map((profiles ?? []).map((p: any) => [p.id, p.full_name || p.email || "—"]));

    const rows = [
      ...(overdue ?? []).map((e: any) => ({
        id: `entry-${e.id}`,
        client: clientName.get(e.client_id) ?? "Sem cliente",
        contractId: e.contract_id as string | null,
        amount: Number(e.amount ?? 0),
        dueDate: e.due_date as string,
        daysLate: Math.max(0, Math.round((Date.now() - new Date(e.due_date).getTime()) / 864e5)),
        reason: "Inadimplência",
        owner: e.owner_id ? (ownerName.get(e.owner_id) ?? "—") : "—",
        status: "Vencido",
      })),
      ...(contracts ?? [])
        .filter((c: any) => c.status === "delinquent" || (c.end_date && c.end_date >= today && c.end_date <= in30))
        .map((c: any) => ({
          id: `contract-${c.id}`,
          client: clientName.get(c.client_id) ?? "Sem cliente",
          contractId: c.id as string,
          amount: Number(c.amount ?? 0),
          dueDate: (c.end_date as string) ?? "—",
          daysLate: 0,
          reason: c.status === "delinquent" ? "Contrato inadimplente" : "Renovação pendente",
          owner: c.owner_id ? (ownerName.get(c.owner_id) ?? "—") : "—",
          status: c.status === "delinquent" ? "Inadimplente" : "Renovação",
        })),
    ].sort((a, b) => b.amount - a.amount);

    return {
      rows,
      totals: {
        total: rows.reduce((a, r) => a + r.amount, 0),
        overdue: rows.filter((r) => r.reason === "Inadimplência").reduce((a, r) => a + r.amount, 0),
        contracts: rows.filter((r) => r.reason !== "Inadimplência").reduce((a, r) => a + r.amount, 0),
        churnRisk: rows.filter((r) => r.reason === "Renovação pendente").reduce((a, r) => a + r.amount, 0),
      },
    };
  });

/** Alertas críticos persistidos. */
export const listSosAlerts = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { data, error } = await supabase
      .from("sos_alerts")
      .select("id, severity, title, description, entity_type, entity_id, status, recommended_action, created_at")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []) as SosAlert[];
  });

/** Recalcula alertas a partir de dados reais (inadimplência e renovações). */
export const refreshSosAlerts = createServerFn({ method: "POST" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const today = new Date().toISOString().slice(0, 10);
    const in30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

    const [{ data: overdue }, { data: contracts }, { data: clients }] = await Promise.all([
      supabase
        .from("finance_entries")
        .select("id, amount, due_date, client_id")
        .eq("organization_id", orgId)
        .eq("type", "income")
        .in("status", ["pending", "overdue"])
        .lt("due_date", today),
      supabase
        .from("contracts")
        .select("id, client_id, amount, end_date, status")
        .eq("organization_id", orgId)
        .in("status", ["active", "delinquent"]),
      supabase.from("clients").select("id, name").eq("organization_id", orgId),
    ]);
    const clientName = new Map((clients ?? []).map((c: any) => [c.id, c.name]));
    const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

    const payload = [
      ...(overdue ?? []).map((e: any) => ({
        organization_id: orgId,
        severity: "critical",
        title: `Cobrança vencida — ${clientName.get(e.client_id) ?? "cliente sem vínculo"}`,
        description: `${money(Number(e.amount ?? 0))} venceu em ${e.due_date}.`,
        entity_type: "finance_entry",
        entity_id: e.id,
        recommended_action: "Acionar o cliente e registrar a negociação da cobrança.",
        dedupe_key: `overdue:${e.id}`,
      })),
      ...(contracts ?? [])
        .filter((c: any) => c.end_date && c.end_date >= today && c.end_date <= in30)
        .map((c: any) => ({
          organization_id: orgId,
          severity: "high",
          title: `Contrato próximo do vencimento — ${clientName.get(c.client_id) ?? "cliente"}`,
          description: `${money(Number(c.amount ?? 0))} com término em ${c.end_date}.`,
          entity_type: "contract",
          entity_id: c.id,
          recommended_action: "Agendar conversa de renovação com o cliente.",
          dedupe_key: `renewal:${c.id}`,
        })),
    ];

    if (payload.length > 0) {
      const { error } = await supabase
        .from("sos_alerts")
        .upsert(payload, { onConflict: "organization_id,dedupe_key", ignoreDuplicates: true });
      if (error) throw new Error(error.message);
    }
    return { created: payload.length };
  });

export const updateSosAlert = createServerFn({ method: "POST" })
  .middleware([requireModule("management")])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["new", "seen", "in_progress", "resolved", "ignored"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase
      .from("sos_alerts")
      .update({
        status: data.status,
        resolved_at: data.status === "resolved" ? new Date().toISOString() : null,
      })
      .eq("id", data.id)
      .eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Pessoas: listagem + custo agregado (salários só chegam a quem tem permissão). */
export const listPeople = createServerFn({ method: "GET" })
  .middleware([requireAnyModule(["people", "management"])])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const [{ data: people, error }, { data: comp }] = await Promise.all([
      supabase
        .from("people")
        .select(
          "id, name, email, phone, role, department, employment_type, status, admission_date, termination_date, manager_id, birth_date",
        )
        .eq("organization_id", orgId)
        .order("name"),
      supabase.from("people_compensation").select("person_id, salary, commission, benefits").eq("organization_id", orgId),
    ]);
    if (error) throw new Error(error.message);

    // Sem permissão de salário, o RLS devolve vazio: a UI simplesmente não mostra custos.
    const canSeeSalary = (comp ?? []).length > 0 || false;
    const costByPerson = new Map<string, number>();
    for (const c of comp ?? []) {
      costByPerson.set(
        c.person_id as string,
        Number(c.salary ?? 0) + Number(c.commission ?? 0) + Number(c.benefits ?? 0),
      );
    }
    const rows: PersonRow[] = (people ?? []).map((p: any) => ({
      ...p,
      monthlyCost: costByPerson.get(p.id) ?? null,
    }));
    const byDepartment = new Map<string, { department: string; headcount: number; cost: number }>();
    for (const p of rows) {
      if (p.status !== "active") continue;
      const key = p.department || "Sem departamento";
      const cur = byDepartment.get(key) ?? { department: key, headcount: 0, cost: 0 };
      cur.headcount += 1;
      cur.cost += p.monthlyCost ?? 0;
      byDepartment.set(key, cur);
    }
    return {
      people: rows,
      canSeeSalary,
      byDepartment: Array.from(byDepartment.values()).sort((a, b) => b.headcount - a.headcount),
      totals: {
        active: rows.filter((p) => p.status === "active").length,
        inactive: rows.filter((p) => p.status !== "active").length,
        monthlyCost: rows.reduce((a, p) => a + (p.monthlyCost ?? 0), 0),
      },
    };
  });

const personInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.string().optional(),
  department: z.string().optional(),
  employment_type: z.enum(["clt", "pj", "freelancer", "intern", "partner"]).default("clt"),
  status: z.enum(["active", "inactive", "terminated"]).default("active"),
  admission_date: z.string().optional().or(z.literal("")),
  termination_date: z.string().optional().or(z.literal("")),
  manager_id: z.string().uuid().optional().nullable(),
  salary: z.number().nonnegative().optional(),
  commission: z.number().nonnegative().optional(),
});

export const upsertPerson = createServerFn({ method: "POST" })
  .middleware([requireAnyModule(["people", "management"])])
  .inputValidator((input) => personInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { salary, commission, id, ...rest } = data;
    const record = {
      ...rest,
      organization_id: orgId,
      email: rest.email || null,
      admission_date: rest.admission_date || null,
      termination_date: rest.termination_date || null,
      manager_id: rest.manager_id || null,
    };
    const query = id
      ? supabase.from("people").update(record).eq("id", id).eq("organization_id", orgId).select("id").maybeSingle()
      : supabase.from("people").insert(record).select("id").single();
    const { data: saved, error } = await query;
    if (error) throw new Error(error.message);

    if (salary !== undefined || commission !== undefined) {
      const { error: compError } = await supabase.from("people_compensation").upsert(
        {
          organization_id: orgId,
          person_id: saved?.id ?? id,
          salary: salary ?? 0,
          commission: commission ?? 0,
          effective_from: new Date().toISOString().slice(0, 10),
        },
        { onConflict: "person_id,effective_from" },
      );
      if (compError) throw new Error(compError.message);
    }
    return { id: saved?.id ?? id };
  });

export const deletePerson = createServerFn({ method: "POST" })
  .middleware([requireAnyModule(["people", "management"])])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { error } = await supabase.from("people").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Catálogo de serviços e contratos — base para o financeiro da etapa 2. */
export const listServices = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { data, error } = await supabase
      .from("services")
      .select("id, name, description, type, default_price, active")
      .eq("organization_id", orgId)
      .order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as ServiceRow[];
  });

export const upsertService = createServerFn({ method: "POST" })
  .middleware([requireModule("management")])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2),
        description: z.string().optional(),
        type: z.enum(["recurring", "one_off", "project"]).default("recurring"),
        default_price: z.number().nonnegative().optional(),
        active: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { id, ...rest } = data;
    const record = { ...rest, organization_id: orgId };
    const { error } = id
      ? await supabase.from("services").update(record).eq("id", id).eq("organization_id", orgId)
      : await supabase.from("services").insert(record);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listCostCenters = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { data, error } = await supabase
      .from("cost_centers")
      .select("id, name, description, active")
      .eq("organization_id", orgId)
      .order("name");
    if (error) throw new Error(error.message);
    return (data ?? []) as CostCenterRow[];
  });

export const upsertCostCenter = createServerFn({ method: "POST" })
  .middleware([requireModule("management")])
  .inputValidator((input) =>
    z.object({ id: z.string().uuid().optional(), name: z.string().min(2), description: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { id, ...rest } = data;
    const { error } = id
      ? await supabase.from("cost_centers").update(rest).eq("id", id).eq("organization_id", orgId)
      : await supabase.from("cost_centers").insert({ ...rest, organization_id: orgId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listContracts = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const [{ data: contracts, error }, { data: clients }, { data: services }] = await Promise.all([
      supabase
        .from("contracts")
        .select(
          "id, client_id, service_id, contract_number, status, start_date, end_date, billing_type, amount, billing_day, payment_method",
        )
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false }),
      supabase.from("clients").select("id, name").eq("organization_id", orgId).order("name"),
      supabase.from("services").select("id, name").eq("organization_id", orgId).order("name"),
    ]);
    if (error) throw new Error(error.message);
    const clientName = new Map((clients ?? []).map((c: any) => [c.id, c.name]));
    const serviceName = new Map((services ?? []).map((s: any) => [s.id, s.name]));
    return {
      contracts: (contracts ?? []).map((c: any) => ({
        ...c,
        clientName: clientName.get(c.client_id) ?? "—",
        serviceName: c.service_id ? (serviceName.get(c.service_id) ?? "—") : "—",
      })) as ContractRow[],
      clients: (clients ?? []) as { id: string; name: string }[],
      services: (services ?? []) as { id: string; name: string }[],
    };
  });

export const upsertContract = createServerFn({ method: "POST" })
  .middleware([requireModule("management")])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        client_id: z.string().uuid(),
        service_id: z.string().uuid().optional().nullable(),
        contract_number: z.string().optional(),
        status: z.enum(["active", "paused", "ended", "cancelled", "delinquent"]).default("active"),
        start_date: z.string(),
        end_date: z.string().optional().or(z.literal("")),
        billing_type: z.enum(["monthly", "quarterly", "semiannual", "annual", "one_off"]).default("monthly"),
        amount: z.number().nonnegative(),
        billing_day: z.number().min(1).max(28).default(5),
        payment_method: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { id, ...rest } = data;
    const record = {
      ...rest,
      organization_id: orgId,
      service_id: rest.service_id || null,
      end_date: rest.end_date || null,
      is_recurring: rest.billing_type !== "one_off",
    };
    const { error } = id
      ? await supabase.from("contracts").update(record).eq("id", id).eq("organization_id", orgId)
      : await supabase.from("contracts").insert(record);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Linha do tempo de auditoria do workspace. */
export const listAuditEvents = createServerFn({ method: "GET" })
  .middleware([requireModule("management")])
  .inputValidator((input) => z.object({ limit: z.number().default(50) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { data: events, error } = await supabase
      .from("audit_events")
      .select("id, entity_type, entity_id, event_type, description, created_at, user_id")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return (events ?? []) as AuditEvent[];
  });
