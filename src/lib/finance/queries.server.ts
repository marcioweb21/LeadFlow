/** Agregações da camada de gestão. Uma leitura por entidade, cálculos em memória. */
import { monthlyValue, riskLevel, RISK_RULES, daysBetween } from "./calc";

export type Range = { from: string; to: string; prevFrom: string; prevTo: string; months: string[] };

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function resolveRange(period: string, custom?: { from?: string; to?: string }): Range {
  const now = new Date();
  const startOfMonth = (offset: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  const endOfMonth = (offset: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset + 1, 0));

  let from: Date;
  let to: Date;
  switch (period) {
    case "last_month":
      from = startOfMonth(-1);
      to = endOfMonth(-1);
      break;
    case "3m":
      from = startOfMonth(-2);
      to = endOfMonth(0);
      break;
    case "6m":
      from = startOfMonth(-5);
      to = endOfMonth(0);
      break;
    case "12m":
      from = startOfMonth(-11);
      to = endOfMonth(0);
      break;
    case "quarter":
      from = startOfMonth(-2);
      to = endOfMonth(0);
      break;
    case "year":
      from = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
      to = new Date(Date.UTC(now.getUTCFullYear(), 11, 31));
      break;
    case "custom":
      from = custom?.from ? new Date(`${custom.from}T00:00:00Z`) : startOfMonth(0);
      to = custom?.to ? new Date(`${custom.to}T00:00:00Z`) : endOfMonth(0);
      break;
    default:
      from = startOfMonth(0);
      to = endOfMonth(0);
  }
  const span = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000) + 1);
  const prevTo = new Date(from.getTime() - 86400000);
  const prevFrom = new Date(prevTo.getTime() - (span - 1) * 86400000);

  const months: string[] = [];
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), 1));
  while (cursor <= to) {
    months.push(iso(cursor));
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return { from: iso(from), to: iso(to), prevFrom: iso(prevFrom), prevTo: iso(prevTo), months };
}

export type Snapshot = Awaited<ReturnType<typeof loadSnapshot>>;

export async function loadSnapshot(supabase: any, orgId: string, range: Range) {
  const [entries, clients, services, projects, tasks, activities, profiles, goals, categories] = await Promise.all([
    supabase
      .from("finance_entries")
      .select("*")
      .eq("organization_id", orgId)
      .gte("competence_date", range.prevFrom)
      .lte("competence_date", range.to),
    supabase.from("clients").select("id, name, company, status, owner_id, started_at, ended_at, churn_reason, end_type, archived_at").eq("organization_id", orgId),
    supabase.from("client_services").select("id, client_id, name, billing_type, value, status, created_at, ended_at").eq("organization_id", orgId),
    supabase.from("projects").select("id, client_id, name, status, owner_id, due_on, completed_at, archived_at").eq("organization_id", orgId),
    supabase.from("tasks").select("id, client_id, project_id, assigned_to, title, status, due_at, completed_at, priority").eq("organization_id", orgId),
    supabase.from("activities").select("id, client_id, type, title, created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(600),
    supabase.from("profiles").select("id, full_name, email").eq("organization_id", orgId),
    supabase.from("finance_goals").select("*").eq("organization_id", orgId),
    supabase.from("finance_categories").select("*").eq("organization_id", orgId).order("name"),
  ]);

  /** Pendências vencidas são derivadas (nunca gravamos "atrasado" como status). */
  const today = iso(new Date());
  const rows = (entries.data ?? []).map((e: any) => ({
    ...e,
    amount: Number(e.amount ?? 0),
    overdue: e.type === "income" && e.status === "pending" && !!e.due_date && e.due_date < today,
  }));

  return {
    today,
    range,
    entries: rows as any[],
    clients: (clients.data ?? []) as any[],
    services: (services.data ?? []) as any[],
    projects: (projects.data ?? []) as any[],
    tasks: (tasks.data ?? []) as any[],
    activities: (activities.data ?? []) as any[],
    profiles: (profiles.data ?? []) as any[],
    goals: (goals.data ?? []) as any[],
    categories: (categories.data ?? []) as any[],
  };
}

const inRange = (date: string | null | undefined, from: string, to: string) => !!date && date >= from && date <= to;

export function isRecurringService(s: any) {
  return ["recorrente", "recurring", "mensal", "monthly"].includes(String(s.billing_type ?? "").toLowerCase());
}

export function activeClients(snap: Snapshot) {
  return snap.clients.filter((c) => !c.archived_at && c.status === "ativo" && !c.ended_at);
}

/** MRR = soma das mensalidades ativas dos clientes ativos. */
export function mrrOf(snap: Snapshot) {
  const active = new Set(activeClients(snap).map((c) => c.id));
  const recurring = snap.services.filter((s) => isRecurringService(s) && s.status === "ativo" && !s.ended_at && active.has(s.client_id));
  const hasClassification = snap.services.some((s) => s.billing_type);
  return {
    value: recurring.reduce((sum, s) => sum + monthlyValue(Number(s.value ?? 0), "monthly"), 0),
    services: recurring,
    hasClassification,
  };
}

export function financeTotals(snap: Snapshot, from: string, to: string) {
  const scoped = snap.entries.filter((e) => inRange(e.competence_date, from, to) && e.status !== "cancelled");
  const income = scoped.filter((e) => e.type === "income");
  const expense = scoped.filter((e) => e.type === "expense");
  const revenue = income.filter((e) => e.status === "paid").reduce((s, e) => s + e.amount, 0);
  const expenses = expense.filter((e) => e.status === "paid").reduce((s, e) => s + e.amount, 0);
  const receivable = income.filter((e) => e.status === "pending").reduce((s, e) => s + e.amount, 0);
  const overdue = income.filter((e) => e.overdue).reduce((s, e) => s + e.amount, 0);
  return { revenue, expenses, result: revenue - expenses, receivable, overdue, count: scoped.length };
}

export function monthlySeries(snap: Snapshot) {
  return snap.range.months.map((month) => {
    const end = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    const t = financeTotals(snap, month, end);
    return { month, revenue: t.revenue, expenses: t.expenses, result: t.result, receivable: t.receivable };
  });
}

/* ------------------------------- Risco ------------------------------- */

export function clientRisk(snap: Snapshot, client: any) {
  const reasons: { label: string; weight: number }[] = [];
  const overdue = snap.entries.filter((e) => e.client_id === client.id && e.overdue);
  if (overdue.length) {
    const worst = Math.max(...overdue.map((e) => daysBetween(e.due_date)));
    reasons.push({ label: `Pagamento atrasado há ${worst} dias`, weight: RISK_RULES.overdueInvoice });
  }
  const late = snap.projects.filter((p) => p.client_id === client.id && !p.completed_at && !p.archived_at && p.due_on && p.due_on < snap.today);
  if (late.length) reasons.push({ label: `${late.length} projeto(s) atrasado(s)`, weight: RISK_RULES.lateProject });

  const lateTasks = snap.tasks.filter((t) => t.client_id === client.id && t.status === "pending" && t.due_at && t.due_at < new Date().toISOString());
  if (lateTasks.length >= 3) reasons.push({ label: `${lateTasks.length} tarefas vencidas`, weight: RISK_RULES.lateTasks });

  const lastActivity = snap.activities.find((a) => a.client_id === client.id)?.created_at ?? client.started_at;
  const idle = lastActivity ? daysBetween(lastActivity) : null;
  if (idle !== null && idle >= 14) reasons.push({ label: `Sem interação há ${idle} dias`, weight: RISK_RULES.noInteraction });

  if (client.status === "cancelamento_solicitado" || client.churn_reason)
    reasons.push({ label: "Cancelamento solicitado", weight: RISK_RULES.cancellationRequested });

  const score = reasons.reduce((s, r) => s + r.weight, 0);
  const mrr = snap.services
    .filter((s) => s.client_id === client.id && isRecurringService(s) && s.status === "ativo" && !s.ended_at)
    .reduce((sum, s) => sum + Number(s.value ?? 0), 0);

  return {
    clientId: client.id,
    name: client.name,
    company: client.company,
    ownerId: client.owner_id,
    score,
    level: riskLevel(score).key,
    levelLabel: riskLevel(score).label,
    reasons,
    mrr,
    overdueAmount: overdue.reduce((s, e) => s + e.amount, 0),
    lastActivity: lastActivity ?? null,
    idleDays: idle,
  };
}

export function riskBoard(snap: Snapshot) {
  return activeClients(snap)
    .map((c) => clientRisk(snap, c))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
}
