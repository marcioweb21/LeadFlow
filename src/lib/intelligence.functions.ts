import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * CAMADA DE INTELIGÊNCIA (Etapa 3).
 *
 * Fonte única de verdade dos indicadores do Lead Flow: MRR, ARR, churn, LTV, CAC,
 * LTV:CAC, payback, margem, rentabilidade, risco, previsões, break-even,
 * concentração e health scores.
 *
 * Regras:
 * - Nenhum dado mockado: tudo vem de finance_entries, contracts, clients,
 *   services, finance_payments e financial_accounts do workspace ativo.
 * - Todas as leituras usam o client autenticado do contexto => RLS garante o
 *   isolamento por workspace.
 * - Quando não há dados suficientes, o indicador retorna `null` + `reason`
 *   ("Dados insuficientes"), nunca zero disfarçado de resultado.
 */

type Supa = { from: (t: string) => any; rpc: (f: string, a?: unknown) => any };

/** Indicador com transparência de cálculo. Value null = dados insuficientes. */
export type Metric = {
  value: number | null;
  previous?: number | null | undefined;
  changePct?: number | null | undefined;
  unit: "currency" | "percent" | "number" | "ratio" | "months";
  label: string;
  help: string;
  formula?: string | undefined;
  inputs?: Record<string, number | string | null> | undefined;
  reason?: string | undefined;
};

const BILLING_FACTOR: Record<string, number> = {
  monthly: 1,
  quarterly: 1 / 3,
  semiannual: 1 / 6,
  annual: 1 / 12,
  one_off: 0,
};

const num = (v: unknown) => Number(v ?? 0);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const today = () => iso(new Date());
const addDays = (days: number, base = new Date()) => iso(new Date(base.getTime() + days * 864e5));
const monthStart = (d: Date) => iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
const monthEnd = (d: Date) => iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
const shiftMonth = (d: Date, delta: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1));
const round2 = (v: number) => Math.round(v * 100) / 100;

function growth(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return round2(((current - previous) / Math.abs(previous)) * 100);
}

function metric(m: Metric): Metric {
  return {
    ...m,
    value: m.value === null ? null : round2(m.value),
    previous: m.previous === null || m.previous === undefined ? m.previous ?? null : round2(m.previous),
    changePct: m.changePct ?? growth(m.value, m.previous ?? null),
    reason: m.value === null ? (m.reason ?? "Dados insuficientes para calcular") : undefined,
  };
}

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

export type IntelligenceSettings = {
  organization_id: string;
  cac_category_ids: string[];
  cost_category_ids: string[];
  min_margin_pct: number;
  max_concentration_pct: number;
  critical_churn_pct: number;
  critical_delinquency_amount: number;
  contract_warning_days: number;
  mrr_drop_alert_pct: number;
  expense_growth_alert_pct: number;
  ltv_cac_excellent: number;
  ltv_cac_healthy: number;
  ltv_cac_warning: number;
  high_margin_pct: number;
  low_margin_pct: number;
  alert_rules: Record<string, boolean>;
};

const DEFAULT_RULES: Record<string, boolean> = {
  delinquency: true,
  margin: true,
  negative_cash: true,
  concentration: true,
  mrr_drop: true,
  expense_growth: true,
  contract_expiring: true,
  churn_risk: true,
};

const defaultSettings = (orgId: string): IntelligenceSettings => ({
  organization_id: orgId,
  cac_category_ids: [],
  cost_category_ids: [],
  min_margin_pct: 30,
  max_concentration_pct: 30,
  critical_churn_pct: 5,
  critical_delinquency_amount: 10000,
  contract_warning_days: 30,
  mrr_drop_alert_pct: 10,
  expense_growth_alert_pct: 20,
  ltv_cac_excellent: 5,
  ltv_cac_healthy: 3,
  ltv_cac_warning: 1,
  high_margin_pct: 50,
  low_margin_pct: 15,
  alert_rules: DEFAULT_RULES,
});

async function loadSettings(supabase: Supa, orgId: string): Promise<IntelligenceSettings> {
  const { data } = await supabase.from("intelligence_settings").select("*").eq("organization_id", orgId).maybeSingle();
  if (!data) return defaultSettings(orgId);
  return {
    ...defaultSettings(orgId),
    ...data,
    cac_category_ids: (data.cac_category_ids ?? []) as string[],
    cost_category_ids: (data.cost_category_ids ?? []) as string[],
    alert_rules: { ...DEFAULT_RULES, ...((data.alert_rules ?? {}) as Record<string, boolean>) },
  };
}

/** Snapshot cru do workspace usado por todos os cálculos (fonte única). */
type Snapshot = {
  orgId: string;
  settings: IntelligenceSettings;
  entries: any[];
  clients: any[];
  contracts: any[];
  services: any[];
  categories: any[];
  accounts: any[];
};

async function loadSnapshot(supabase: Supa, orgId: string, monthsBack = 24): Promise<Snapshot> {
  const since = monthStart(shiftMonth(new Date(), -monthsBack));
  const [settings, entriesRes, clientsRes, contractsRes, servicesRes, categoriesRes, accountsRes] = await Promise.all([
    loadSettings(supabase, orgId),
    supabase
      .from("finance_entries")
      .select(
        "id, type, amount, paid_amount, status, due_date, paid_at, competence_date, client_id, service_id, contract_id, category_id, cost_center_id, is_recurring, description",
      )
      .eq("organization_id", orgId)
      .gte("competence_date", since),
    supabase.from("clients").select("id, name, status, started_at, ended_at, created_at, churn_reason").eq("organization_id", orgId),
    supabase
      .from("contracts")
      .select("id, client_id, service_id, status, amount, billing_type, is_recurring, start_date, end_date, cancelled_at, created_at")
      .eq("organization_id", orgId),
    supabase.from("services").select("id, name, type").eq("organization_id", orgId),
    supabase.from("finance_categories").select("id, name, kind").eq("organization_id", orgId),
    supabase.from("financial_accounts").select("id, name, initial_balance, active").eq("organization_id", orgId),
  ]);

  return {
    orgId,
    settings,
    entries: entriesRes.data ?? [],
    clients: clientsRes.data ?? [],
    contracts: contractsRes.data ?? [],
    services: servicesRes.data ?? [],
    categories: categoriesRes.data ?? [],
    accounts: accountsRes.data ?? [],
  };
}

/* ----------------------------- CÁLCULOS BASE ----------------------------- */

const isRecurringContract = (c: any) =>
  (c.is_recurring ?? true) && (BILLING_FACTOR[String(c.billing_type)] ?? 0) > 0;

const contractMrr = (c: any) => num(c.amount) * (BILLING_FACTOR[String(c.billing_type)] ?? 0);

const activeOn = (c: any, dateIso: string) => {
  if (!isRecurringContract(c)) return false;
  if (c.start_date && String(c.start_date) > dateIso) return false;
  const ended = (c.cancelled_at ? String(c.cancelled_at).slice(0, 10) : null) ?? (c.end_date ? String(c.end_date) : null);
  if (ended && ended < dateIso) return false;
  if (c.status === "cancelled" && (!c.cancelled_at || String(c.cancelled_at).slice(0, 10) <= dateIso)) return false;
  return true;
};

/** MRR na data informada, considerando somente contratos recorrentes ativos. */
function mrrAt(contracts: any[], dateIso: string) {
  return contracts.filter((c) => activeOn(c, dateIso)).reduce((acc, c) => acc + contractMrr(c), 0);
}

function mrrMovements(contracts: any[], startIso: string, endIso: string) {
  const inRange = (v: string | null | undefined) => !!v && String(v).slice(0, 10) >= startIso && String(v).slice(0, 10) <= endIso;
  const recurring = contracts.filter(isRecurringContract);
  const newMrr = recurring.filter((c) => inRange(c.start_date)).reduce((a, c) => a + contractMrr(c), 0);
  const churned = recurring
    .filter((c) => inRange(c.cancelled_at) || (c.status !== "active" && inRange(c.end_date)))
    .reduce((a, c) => a + contractMrr(c), 0);
  return { newMrr, churnedMrr: churned };
}

function periodEntries(entries: any[], startIso: string, endIso: string) {
  return entries.filter((e) => {
    const d = String(e.competence_date);
    return d >= startIso && d <= endIso && e.status !== "cancelled";
  });
}

const sumAmount = (rows: any[]) => rows.reduce((a, e) => a + num(e.amount), 0);
const sumPaid = (rows: any[]) => rows.reduce((a, e) => a + (e.paid_amount != null ? num(e.paid_amount) : num(e.amount)), 0);

/** Custos considerados no CAC conforme as categorias configuradas. */
function cacInvestment(entries: any[], settings: IntelligenceSettings) {
  if (settings.cac_category_ids.length === 0) return null;
  return entries
    .filter((e) => e.type === "expense" && e.category_id && settings.cac_category_ids.includes(e.category_id))
    .reduce((a, e) => a + num(e.amount), 0);
}

/* ------------------------------ CONFIGURAÇÃO ----------------------------- */

export const getIntelligenceSettings = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const [settings, { data: categories }] = await Promise.all([
      loadSettings(supabase, orgId),
      supabase.from("finance_categories").select("id, name, kind").eq("organization_id", orgId).order("name"),
    ]);
    return { settings, categories: (categories ?? []) as { id: string; name: string; kind: string }[] };
  });

const settingsInput = z.object({
  cac_category_ids: z.array(z.string()).optional(),
  cost_category_ids: z.array(z.string()).optional(),
  min_margin_pct: z.number().optional(),
  max_concentration_pct: z.number().optional(),
  critical_churn_pct: z.number().optional(),
  critical_delinquency_amount: z.number().optional(),
  contract_warning_days: z.number().int().optional(),
  mrr_drop_alert_pct: z.number().optional(),
  expense_growth_alert_pct: z.number().optional(),
  ltv_cac_excellent: z.number().optional(),
  ltv_cac_healthy: z.number().optional(),
  ltv_cac_warning: z.number().optional(),
  high_margin_pct: z.number().optional(),
  low_margin_pct: z.number().optional(),
  alert_rules: z.record(z.string(), z.boolean()).optional(),
});

export const saveIntelligenceSettings = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => settingsInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const before = await loadSettings(supabase, orgId);

    const { error } = await supabase
      .from("intelligence_settings")
      .upsert({ organization_id: orgId, ...data }, { onConflict: "organization_id" });
    if (error) throw new Error(error.message);

    const after = await loadSettings(supabase, orgId);
    const changed: Record<string, { from: string; to: string }> = {};
    for (const key of Object.keys(data) as (keyof IntelligenceSettings)[]) {
      if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
        changed[key as string] = { from: JSON.stringify(before[key]), to: JSON.stringify(after[key]) };
      }
    }
    if (Object.keys(changed).length > 0) {
      await supabase.from("audit_events").insert({
        organization_id: orgId,
        entity_type: "intelligence_settings",
        entity_id: orgId,
        event_type: "updated",
        description: "Configurações de inteligência atualizadas",
        user_id: userId,
        metadata: changed,
      });
    }
    return { settings: after, changed };
  });

/* --------------------------- DASHBOARD EXECUTIVO -------------------------- */

export const getExecutiveDashboard = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ month: z.string().optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const snap = await loadSnapshot(supabase, orgId);
    const { settings } = snap;

    const ref = data.month ? new Date(`${data.month}-01T00:00:00Z`) : new Date();
    const start = monthStart(ref);
    const end = monthEnd(ref);
    const prevRef = shiftMonth(ref, -1);
    const prevStart = monthStart(prevRef);
    const prevEnd = monthEnd(prevRef);
    const day = today();

    const cur = periodEntries(snap.entries, start, end);
    const prev = periodEntries(snap.entries, prevStart, prevEnd);

    const income = cur.filter((e) => e.type === "income");
    const expense = cur.filter((e) => e.type === "expense");
    const prevIncome = prev.filter((e) => e.type === "income");
    const prevExpense = prev.filter((e) => e.type === "expense");

    const revenue = sumAmount(income);
    const prevRevenue = sumAmount(prevIncome);
    const received = sumPaid(income.filter((e) => e.status === "paid"));
    const prevReceived = sumPaid(prevIncome.filter((e) => e.status === "paid"));
    const expenses = sumAmount(expense);
    const prevExpenses = sumAmount(prevExpense);
    const profit = revenue - expenses;
    const prevProfit = prevRevenue - prevExpenses;
    const margin = revenue > 0 ? (profit / revenue) * 100 : null;
    const prevMargin = prevRevenue > 0 ? (prevProfit / prevRevenue) * 100 : null;

    const mrr = mrrAt(snap.contracts, end < day ? end : day);
    const prevMrr = mrrAt(snap.contracts, prevEnd);
    const moves = mrrMovements(snap.contracts, start, end);

    const activeClients = snap.clients.filter((c) => c.status === "active").length;
    const lostClients = snap.clients.filter((c) => c.ended_at && String(c.ended_at).slice(0, 10) >= start && String(c.ended_at).slice(0, 10) <= end).length;
    const newClients = snap.clients.filter((c) => {
      const d = String(c.started_at ?? c.created_at).slice(0, 10);
      return d >= start && d <= end;
    }).length;
    const baseClients = activeClients + lostClients;
    const customerChurn = baseClients > 0 ? (lostClients / baseClients) * 100 : null;
    const revenueChurn = prevMrr > 0 ? (moves.churnedMrr / prevMrr) * 100 : null;

    const arpa = activeClients > 0 && mrr > 0 ? mrr / activeClients : null;
    const ltv = arpa !== null && revenueChurn !== null && revenueChurn > 0 ? arpa / (revenueChurn / 100) : null;

    const cacInvest = cacInvestment(cur, settings);
    const cac = cacInvest !== null && newClients > 0 ? cacInvest / newClients : null;
    const ltvCac = ltv !== null && cac !== null && cac > 0 ? ltv / cac : null;
    const monthlyMargin = arpa !== null && margin !== null ? arpa * (margin / 100) : null;
    const payback = cac !== null && monthlyMargin !== null && monthlyMargin > 0 ? cac / monthlyMargin : null;

    // Inadimplência e receita em risco (mesma definição usada em /financeiro)
    const overdueRows = snap.entries.filter(
      (e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) < day,
    );
    const delinquency = sumAmount(overdueRows);
    const warningDate = addDays(settings.contract_warning_days);
    const expiring = snap.contracts.filter(
      (c) => c.status === "active" && c.end_date && String(c.end_date) >= day && String(c.end_date) <= warningDate,
    );
    const revenueAtRisk = delinquency + expiring.reduce((a, c) => a + num(c.amount), 0);

    // Caixa atual = saldo inicial das contas + recebido - pago (histórico carregado)
    const initialBalance = snap.accounts.filter((a) => a.active !== false).reduce((a, x) => a + num(x.initial_balance), 0);
    const paidIn = sumPaid(snap.entries.filter((e) => e.type === "income" && e.status === "paid"));
    const paidOut = sumPaid(snap.entries.filter((e) => e.type === "expense" && e.status === "paid"));
    const cash = initialBalance + paidIn - paidOut;

    // Concentração de receita (12 meses)
    const yearStart = monthStart(shiftMonth(ref, -11));
    const yearIncome = snap.entries.filter(
      (e) => e.type === "income" && e.status !== "cancelled" && String(e.competence_date) >= yearStart && String(e.competence_date) <= end,
    );
    const byClient = new Map<string, number>();
    for (const e of yearIncome) byClient.set(e.client_id ?? "sem-cliente", (byClient.get(e.client_id ?? "sem-cliente") ?? 0) + num(e.amount));
    const totalYear = Array.from(byClient.values()).reduce((a, v) => a + v, 0);
    const clientName = new Map(snap.clients.map((c) => [c.id, c.name as string]));
    const ranked = Array.from(byClient, ([id, value]) => ({
      id,
      name: clientName.get(id) ?? "Sem cliente",
      value,
      share: totalYear > 0 ? (value / totalYear) * 100 : 0,
    })).sort((a, b) => b.value - a.value);
    const shareOf = (n: number) => (totalYear > 0 ? (ranked.slice(0, n).reduce((a, r) => a + r.value, 0) / totalYear) * 100 : null);
    const concentration = { top1: shareOf(1), top5: shareOf(5), top10: shareOf(10), clients: ranked.slice(0, 10) };

    // Break-even: custos fixos = despesas recorrentes do mês; margem = margem atual
    const fixedCosts = expense.filter((e) => e.is_recurring).reduce((a, e) => a + num(e.amount), 0);
    const marginRate = margin !== null ? margin / 100 : null;
    const breakEven = fixedCosts > 0 && marginRate !== null && marginRate > 0 ? fixedCosts / marginRate : null;

    // Health score da empresa (componentes 0-100 a partir de dados reais)
    const clamp = (v: number) => Math.max(0, Math.min(100, v));
    const components: { key: string; label: string; score: number | null }[] = [
      { key: "cash", label: "Caixa", score: cash > 0 && expenses > 0 ? clamp((cash / expenses) * 33) : cash > 0 ? 100 : 0 },
      { key: "margin", label: "Margem", score: margin === null ? null : clamp((margin / settings.min_margin_pct) * 70) },
      { key: "churn", label: "Churn", score: customerChurn === null ? null : clamp(100 - (customerChurn / settings.critical_churn_pct) * 50) },
      {
        key: "delinquency",
        label: "Inadimplência",
        score: revenue > 0 ? clamp(100 - (delinquency / revenue) * 100) : null,
      },
      { key: "growth", label: "Crescimento", score: prevRevenue > 0 ? clamp(50 + (growth(revenue, prevRevenue) ?? 0)) : null },
      {
        key: "concentration",
        label: "Concentração",
        score: concentration.top1 === null ? null : clamp(100 - (concentration.top1 / settings.max_concentration_pct) * 50),
      },
      { key: "recurring", label: "Receita recorrente", score: revenue > 0 ? clamp((mrr / revenue) * 100) : null },
    ];
    const available = components.filter((c) => c.score !== null);
    const healthScore = available.length >= 3 ? available.reduce((a, c) => a + (c.score as number), 0) / available.length : null;

    // Metas do mês
    const { data: goal } = await supabase
      .from("finance_goals")
      .select("*")
      .eq("organization_id", orgId)
      .eq("month", start)
      .maybeSingle();

    const elapsed = Math.max(1, new Date(day) >= new Date(end) ? 30 : new Date(day).getUTCDate());
    const daysInMonth = Number(end.slice(8, 10));
    const projectedRevenue = day >= start && day <= end ? (revenue / elapsed) * daysInMonth : revenue;
    const goals = goal
      ? [
          { key: "revenue", label: "Receita", target: num(goal.revenue_goal), current: revenue, projected: projectedRevenue },
          { key: "mrr", label: "MRR", target: num(goal.mrr_goal), current: mrr, projected: mrr },
          { key: "profit", label: "Lucro", target: num(goal.profit_goal), current: profit, projected: profit },
          { key: "margin", label: "Margem %", target: num(goal.margin_goal), current: margin ?? 0, projected: margin ?? 0 },
          { key: "clients", label: "Novos clientes", target: num(goal.new_clients_goal), current: newClients, projected: newClients },
        ].filter((g) => g.target > 0)
      : [];

    // Alertas abertos (SOS)
    const { data: alerts } = await supabase
      .from("sos_alerts")
      .select("id, title, severity, category, impact_value, reason, entity_type, entity_id, created_at")
      .eq("organization_id", orgId)
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(8);

    const kpis: Record<string, Metric> = {
      revenue: metric({
        label: "Receita do mês",
        unit: "currency",
        value: revenue,
        previous: prevRevenue,
        help: "Receitas lançadas por competência no mês, excluindo canceladas.",
        formula: "Σ lançamentos de receita do mês (competência)",
      }),
      received: metric({
        label: "Receita recebida",
        unit: "currency",
        value: received,
        previous: prevReceived,
        help: "Parte da receita do mês que já entrou no caixa.",
        formula: "Σ receitas com status pago",
      }),
      mrr: metric({
        label: "MRR",
        unit: "currency",
        value: mrr,
        previous: prevMrr,
        help: "Receita mensal recorrente proveniente de contratos recorrentes ativos.",
        formula: "Σ (valor do contrato × fator mensal do ciclo)",
        inputs: { contratos_recorrentes_ativos: snap.contracts.filter((c) => activeOn(c, day)).length },
      }),
      arr: metric({
        label: "ARR",
        unit: "currency",
        value: mrr > 0 ? mrr * 12 : null,
        previous: prevMrr > 0 ? prevMrr * 12 : null,
        help: "Receita recorrente anualizada. Não inclui receita avulsa.",
        formula: "MRR × 12",
      }),
      expenses: metric({
        label: "Despesas",
        unit: "currency",
        value: expenses,
        previous: prevExpenses,
        help: "Despesas lançadas por competência no mês.",
        formula: "Σ lançamentos de despesa do mês",
      }),
      profit: metric({
        label: "Lucro",
        unit: "currency",
        value: profit,
        previous: prevProfit,
        help: "Receita menos despesas no regime de competência.",
        formula: "Receita − Despesas",
      }),
      margin: metric({
        label: "Margem",
        unit: "percent",
        value: margin,
        previous: prevMargin,
        help: "Percentual da receita que sobra depois das despesas.",
        formula: "Lucro ÷ Receita × 100",
      }),
      activeClients: metric({
        label: "Clientes ativos",
        unit: "number",
        value: activeClients,
        previous: null,
        help: "Clientes com status ativo no workspace.",
      }),
      customerChurn: metric({
        label: "Churn de clientes",
        unit: "percent",
        value: customerChurn,
        help: "Percentual de clientes perdidos sobre a base do período.",
        formula: "Clientes perdidos ÷ (ativos + perdidos) × 100",
        inputs: { perdidos: lostClients, base: baseClients },
      }),
      revenueChurn: metric({
        label: "Churn de receita",
        unit: "percent",
        value: revenueChurn,
        help: "Percentual do MRR perdido no mês em relação ao MRR do mês anterior.",
        formula: "MRR perdido ÷ MRR do mês anterior × 100",
        inputs: { mrr_perdido: round2(moves.churnedMrr), mrr_anterior: round2(prevMrr) },
      }),
      ltv: metric({
        label: "LTV",
        unit: "currency",
        value: ltv,
        help: "Estimativa do valor econômico gerado por um cliente durante o relacionamento.",
        formula: "ARPA ÷ Revenue Churn",
        inputs: { arpa: arpa === null ? null : round2(arpa), revenue_churn_pct: revenueChurn === null ? null : round2(revenueChurn) },
        reason: revenueChurn === null || revenueChurn === 0 ? "Sem churn de receita medido no período" : undefined,
      }),
      cac: metric({
        label: "CAC",
        unit: "currency",
        value: cac,
        help: "Quanto a empresa investiu, em média, para adquirir cada novo cliente.",
        formula: "Investimento das categorias selecionadas ÷ novos clientes",
        inputs: { investimento: cacInvest === null ? null : round2(cacInvest), novos_clientes: newClients },
        reason:
          cacInvest === null
            ? "Selecione as categorias de despesa consideradas no CAC em Configurações → Inteligência"
            : newClients === 0
              ? "Nenhum cliente novo no período"
              : undefined,
      }),
      ltvCac: metric({
        label: "LTV:CAC",
        unit: "ratio",
        value: ltvCac,
        help: "Quantas vezes o valor do cliente cobre o custo de adquiri-lo.",
        formula: "LTV ÷ CAC",
      }),
      payback: metric({
        label: "Payback do CAC",
        unit: "months",
        value: payback,
        help: "Meses de margem de contribuição necessários para recuperar o CAC.",
        formula: "CAC ÷ margem mensal por cliente",
        inputs: { margem_mensal_por_cliente: monthlyMargin === null ? null : round2(monthlyMargin) },
      }),
      cash: metric({
        label: "Caixa",
        unit: "currency",
        value: snap.accounts.length > 0 || paidIn > 0 || paidOut > 0 ? cash : null,
        help: "Saldo inicial das contas somado aos recebimentos e subtraídos os pagamentos já realizados.",
        formula: "Saldo inicial + recebido − pago",
      }),
      delinquency: metric({
        label: "Inadimplência",
        unit: "currency",
        value: delinquency,
        help: "Cobranças vencidas e ainda não pagas.",
        formula: "Σ receitas vencidas não pagas",
      }),
      revenueAtRisk: metric({
        label: "Receita em risco",
        unit: "currency",
        value: revenueAtRisk,
        help: "Cobranças vencidas somadas aos contratos próximos do encerramento.",
        formula: "Inadimplência + contratos a vencer na janela configurada",
      }),
      healthScore: metric({
        label: "Health Score",
        unit: "number",
        value: healthScore,
        help: "Nota de 0 a 100 combinando caixa, margem, churn, inadimplência, crescimento, concentração e recorrência.",
        formula: "Média dos componentes disponíveis",
        reason: "Poucos indicadores disponíveis para compor o score",
      }),
    };

    const ltvCacStatus =
      ltvCac === null
        ? null
        : ltvCac >= settings.ltv_cac_excellent
          ? "Excelente"
          : ltvCac >= settings.ltv_cac_healthy
            ? "Saudável"
            : ltvCac >= settings.ltv_cac_warning
              ? "Atenção"
              : "Crítico";

    // Séries mensais (12 meses) para crescimento
    const series: { month: string; revenue: number; expense: number; profit: number; mrr: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const m = shiftMonth(ref, -i);
      const s = monthStart(m);
      const e = monthEnd(m);
      const rows = periodEntries(snap.entries, s, e);
      const rev = sumAmount(rows.filter((r) => r.type === "income"));
      const exp = sumAmount(rows.filter((r) => r.type === "expense"));
      series.push({ month: s.slice(0, 7), revenue: round2(rev), expense: round2(exp), profit: round2(rev - exp), mrr: round2(mrrAt(snap.contracts, e)) });
    }

    const opportunities: { title: string; detail: string }[] = [];
    if (moves.newMrr > 0) opportunities.push({ title: "MRR novo entrando", detail: `Novos contratos recorrentes somam ${round2(moves.newMrr)} de MRR neste mês.` });
    if (delinquency > 0) opportunities.push({ title: "Recuperação de inadimplência", detail: `Há ${round2(delinquency)} vencidos passíveis de recuperação imediata.` });
    if (margin !== null && margin >= settings.high_margin_pct)
      opportunities.push({ title: "Margem acima do alvo", detail: `Margem de ${round2(margin)}% permite investir em aquisição.` });

    const risks: { title: string; detail: string }[] = [];
    if (concentration.top1 !== null && concentration.top1 > settings.max_concentration_pct)
      risks.push({ title: "Concentração de receita", detail: `${ranked[0]?.name} representa ${round2(concentration.top1)}% da receita dos últimos 12 meses.` });
    if (delinquency > settings.critical_delinquency_amount)
      risks.push({ title: "Inadimplência acima do limite", detail: `Vencidos somam ${round2(delinquency)}.` });
    if (margin !== null && margin < settings.min_margin_pct)
      risks.push({ title: "Margem abaixo do mínimo", detail: `Margem de ${round2(margin)}% contra o mínimo de ${settings.min_margin_pct}%.` });
    if (expiring.length > 0)
      risks.push({ title: "Contratos a vencer", detail: `${expiring.length} contrato(s) encerram nos próximos ${settings.contract_warning_days} dias.` });

    return {
      period: { start, end, month: start.slice(0, 7) },
      hasData: snap.entries.length > 0 || snap.contracts.length > 0 || snap.clients.length > 0,
      kpis,
      mrrMovements: {
        newMrr: round2(moves.newMrr),
        churnedMrr: round2(moves.churnedMrr),
        netMrr: round2(mrr - prevMrr),
        expansionMrr: null as number | null,
        contractionMrr: null as number | null,
        note: "Expansão e contração exigem histórico de alterações de valor de contrato — ainda não registrado.",
      },
      ltvCacStatus,
      breakEven: {
        fixedCosts: round2(fixedCosts),
        marginPct: margin === null ? null : round2(margin),
        requiredRevenue: breakEven === null ? null : round2(breakEven),
      },
      concentration,
      healthComponents: components.map((c) => ({ ...c, score: c.score === null ? null : Math.round(c.score) })),
      goals: goals.map((g) => ({
        ...g,
        target: round2(g.target),
        current: round2(g.current),
        projected: round2(g.projected),
        pct: g.target > 0 ? round2((g.current / g.target) * 100) : 0,
        gap: round2(g.target - g.current),
      })),
      series,
      alerts: alerts ?? [],
      opportunities,
      risks,
    };
  });

/* ------------------------------ RENTABILIDADE ----------------------------- */

export const getProfitability = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ months: z.number().int().min(1).max(24).optional() }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const snap = await loadSnapshot(supabase, orgId);
    const months = data.months ?? 12;
    const start = monthStart(shiftMonth(new Date(), -(months - 1)));
    const end = monthEnd(new Date());
    const rows = periodEntries(snap.entries, start, end);
    const s = snap.settings;

    const isCost = (e: any) =>
      e.type === "expense" && (s.cost_category_ids.length === 0 || (e.category_id && s.cost_category_ids.includes(e.category_id)));

    const classify = (marginPct: number | null) => {
      if (marginPct === null) return "Sem dados";
      if (marginPct < 0) return "Prejuízo";
      if (marginPct >= s.high_margin_pct) return "Alta rentabilidade";
      if (marginPct >= s.low_margin_pct) return "Rentável";
      return "Baixa rentabilidade";
    };

    const clientName = new Map(snap.clients.map((c) => [c.id, c.name as string]));
    const serviceName = new Map(snap.services.map((c) => [c.id, c.name as string]));

    const aggregate = (key: "client_id" | "service_id", names: Map<string, string>) => {
      const acc = new Map<string, { id: string; name: string; revenue: number; cost: number; clients: Set<string> }>();
      for (const e of rows) {
        const id = (e[key] as string | null) ?? "sem-vinculo";
        const item = acc.get(id) ?? { id, name: names.get(id) ?? "Sem vínculo", revenue: 0, cost: 0, clients: new Set<string>() };
        if (e.type === "income") {
          item.revenue += num(e.amount);
          if (e.client_id) item.clients.add(e.client_id);
        } else if (isCost(e)) item.cost += num(e.amount);
        acc.set(id, item);
      }
      return Array.from(acc.values())
        .map((i) => {
          const marginValue = i.revenue - i.cost;
          const marginPct = i.revenue > 0 ? (marginValue / i.revenue) * 100 : null;
          return {
            id: i.id,
            name: i.name,
            clients: i.clients.size,
            revenue: round2(i.revenue),
            cost: round2(i.cost),
            margin: round2(marginValue),
            marginPct: marginPct === null ? null : round2(marginPct),
            classification: classify(marginPct),
          };
        })
        .sort((a, b) => b.margin - a.margin);
    };

    const mrrByClient = new Map<string, number>();
    for (const c of snap.contracts.filter((c) => activeOn(c, today())))
      mrrByClient.set(c.client_id, (mrrByClient.get(c.client_id) ?? 0) + contractMrr(c));

    const clients = aggregate("client_id", clientName as Map<string, string>).map((r) => ({
      ...r,
      mrr: round2(mrrByClient.get(r.id) ?? 0),
    }));

    return {
      period: { start, end, months },
      clients,
      services: aggregate("service_id", serviceName as Map<string, string>),
      thresholds: { high: s.high_margin_pct, low: s.low_margin_pct },
      costScope: s.cost_category_ids.length === 0 ? "todas as despesas" : "categorias de custo selecionadas",
    };
  });

/* -------------------------------- PREVISÕES ------------------------------- */

const HORIZONS = [30, 60, 90, 180, 365];

export const getForecast = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const snap = await loadSnapshot(supabase, orgId);
    const day = today();

    // Histórico de pagamento: proporção de receitas pagas nos últimos 6 meses.
    const histStart = monthStart(shiftMonth(new Date(), -6));
    const hist = snap.entries.filter((e) => e.type === "income" && String(e.competence_date) >= histStart && e.status !== "cancelled");
    const histTotal = sumAmount(hist);
    const histPaid = sumAmount(hist.filter((e) => e.status === "paid"));
    const collectionRate = histTotal > 0 ? histPaid / histTotal : null;

    const openIncome = snap.entries.filter((e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled");
    const openExpense = snap.entries.filter((e) => e.type === "expense" && e.status !== "paid" && e.status !== "cancelled");

    const revenue = HORIZONS.map((h) => {
      const limit = addDays(h);
      const scheduled = openIncome.filter((e) => e.due_date && String(e.due_date) >= day && String(e.due_date) <= limit);
      const contracted = sumAmount(scheduled);
      // Contratos recorrentes ainda sem cobrança gerada no horizonte
      const recurring = snap.contracts
        .filter((c) => activeOn(c, day))
        .reduce((a, c) => a + contractMrr(c) * (h / 30), 0);
      const overdue = sumAmount(openIncome.filter((e) => e.due_date && String(e.due_date) < day));
      const atRisk = overdue + sumAmount(scheduled.filter((e) => e.status === "overdue"));
      const base = contracted + Math.max(0, recurring - contracted);
      return {
        days: h,
        contracted: round2(contracted),
        recurringProjection: round2(recurring),
        probable: collectionRate === null ? null : round2(base * collectionRate),
        atRisk: round2(atRisk),
      };
    });

    const initialBalance = snap.accounts.filter((a) => a.active !== false).reduce((a, x) => a + num(x.initial_balance), 0);
    const paidIn = sumPaid(snap.entries.filter((e) => e.type === "income" && e.status === "paid"));
    const paidOut = sumPaid(snap.entries.filter((e) => e.type === "expense" && e.status === "paid"));
    let running = initialBalance + paidIn - paidOut;
    const currentCash = running;

    const cash = HORIZONS.map((h) => {
      const limit = addDays(h);
      const inflow = sumAmount(openIncome.filter((e) => e.due_date && String(e.due_date) <= limit)) * (collectionRate ?? 1);
      const outflow = sumAmount(openExpense.filter((e) => e.due_date && String(e.due_date) <= limit));
      return { days: h, inflow: round2(inflow), outflow: round2(outflow), projected: round2(currentCash + inflow - outflow) };
    });

    // Curva mensal de caixa para gráfico (12 meses)
    const curve: { month: string; projected: number }[] = [];
    running = currentCash;
    for (let i = 0; i < 12; i++) {
      const m = shiftMonth(new Date(), i);
      const s = monthStart(m);
      const e = monthEnd(m);
      const inflow = sumAmount(openIncome.filter((x) => x.due_date && String(x.due_date) >= s && String(x.due_date) <= e)) * (collectionRate ?? 1);
      const outflow = sumAmount(openExpense.filter((x) => x.due_date && String(x.due_date) >= s && String(x.due_date) <= e));
      running += inflow - outflow;
      curve.push({ month: s.slice(0, 7), projected: round2(running) });
    }

    const negative = curve.find((c) => c.projected < 0) ?? null;
    const worst = curve.reduce<{ month: string; projected: number } | null>((acc, c) => (!acc || c.projected < acc.projected ? c : acc), null);

    return {
      generatedAt: new Date().toISOString(),
      collectionRate: collectionRate === null ? null : round2(collectionRate * 100),
      currentCash: round2(currentCash),
      revenue,
      cash,
      curve,
      warnings: {
        firstNegativeMonth: negative?.month ?? null,
        lowestProjected: worst,
      },
    };
  });

/* ------------------------- RISCO E HEALTH DO CLIENTE ---------------------- */

export const getClientRisk = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const snap = await loadSnapshot(supabase, orgId);
    const s = snap.settings;
    const day = today();
    const warnDate = addDays(s.contract_warning_days);
    const last90 = addDays(-90);
    const prev90 = addDays(-180);

    const rows = snap.clients
      .filter((c) => c.status === "active" || c.status === "delinquent")
      .map((client) => {
        const factors: { label: string; points: number }[] = [];
        const entries = snap.entries.filter((e) => e.client_id === client.id);
        const contracts = snap.contracts.filter((c) => c.client_id === client.id);

        const overdue = entries.filter(
          (e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) < day,
        );
        const overdueAmount = sumAmount(overdue);
        if (overdue.length > 0) {
          const oldest = overdue.reduce((a, e) => (String(e.due_date) < a ? String(e.due_date) : a), day);
          const daysLate = Math.round((Date.now() - new Date(oldest).getTime()) / 864e5);
          const points = Math.min(35, 15 + Math.round(daysLate / 5));
          factors.push({ label: `Cobrança vencida há ${daysLate} dias`, points });
        }

        const expiring = contracts.filter((c) => c.status === "active" && c.end_date && String(c.end_date) >= day && String(c.end_date) <= warnDate);
        if (expiring.length > 0) factors.push({ label: "Contrato próximo do encerramento", points: 20 });

        const cancelled = contracts.filter((c) => c.status === "cancelled" || c.cancelled_at);
        if (cancelled.length > 0 && contracts.some((c) => c.status === "active"))
          factors.push({ label: "Já cancelou um contrato antes", points: 10 });

        const recent = sumAmount(entries.filter((e) => e.type === "income" && String(e.competence_date) >= last90));
        const older = sumAmount(entries.filter((e) => e.type === "income" && String(e.competence_date) >= prev90 && String(e.competence_date) < last90));
        if (older > 0 && recent < older * 0.7)
          factors.push({ label: `Receita caiu ${Math.round((1 - recent / older) * 100)}% nos últimos 90 dias`, points: 15 });

        const latePayments = entries.filter((e) => e.type === "income" && e.status === "paid" && e.due_date && e.paid_at && String(e.paid_at).slice(0, 10) > String(e.due_date));
        if (latePayments.length >= 2) factors.push({ label: `${latePayments.length} pagamentos com atraso no histórico`, points: 12 });

        if (contracts.filter((c) => activeOn(c, day)).length === 0 && contracts.length > 0)
          factors.push({ label: "Sem contrato recorrente ativo", points: 10 });

        const score = Math.min(100, factors.reduce((a, f) => a + f.points, 0));
        const level = score >= 75 ? "Crítico" : score >= 50 ? "Alto" : score >= 25 ? "Médio" : "Baixo";
        const health = Math.max(0, 100 - score);
        const healthLevel = health >= 75 ? "Saudável" : health >= 50 ? "Atenção" : health >= 25 ? "Risco" : "Crítico";
        const mrr = contracts.filter((c) => activeOn(c, day)).reduce((a, c) => a + contractMrr(c), 0);

        return {
          clientId: client.id as string,
          name: client.name as string,
          score,
          level,
          health,
          healthLevel,
          factors,
          overdueAmount: round2(overdueAmount),
          mrr: round2(mrr),
          revenueAtRisk: round2(overdueAmount + expiring.reduce((a, c) => a + num(c.amount), 0)),
          recommendedAction:
            score >= 50
              ? "Entrar em contato com o cliente, negociar pendências e avaliar a renovação."
              : score >= 25
                ? "Acompanhar de perto o próximo ciclo de cobrança."
                : "Sem ação necessária.",
        };
      })
      .filter((r) => r.factors.length > 0)
      .sort((a, b) => b.score - a.score);

    return {
      rows,
      totals: {
        clients: rows.length,
        critical: rows.filter((r) => r.level === "Crítico").length,
        high: rows.filter((r) => r.level === "Alto").length,
        revenueAtRisk: round2(rows.reduce((a, r) => a + r.revenueAtRisk, 0)),
      },
    };
  });

/* --------------------------- MOTOR DE ALERTAS ----------------------------- */

type AlertDraft = {
  dedupe_key: string;
  title: string;
  description: string;
  category: string;
  severity: "critical" | "high" | "medium" | "low";
  impact_value?: number;
  reason: string;
  recommended_action: string;
  entity_type?: string;
  entity_id?: string;
};

export const runIntelligenceScan = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const snap = await loadSnapshot(supabase, orgId);
    const s = snap.settings;
    const rules = s.alert_rules;
    const day = today();
    const drafts: AlertDraft[] = [];

    const ref = new Date();
    const start = monthStart(ref);
    const end = monthEnd(ref);
    const prevStart = monthStart(shiftMonth(ref, -1));
    const prevEnd = monthEnd(shiftMonth(ref, -1));
    const cur = periodEntries(snap.entries, start, end);
    const prev = periodEntries(snap.entries, prevStart, prevEnd);
    const revenue = sumAmount(cur.filter((e) => e.type === "income"));
    const expenses = sumAmount(cur.filter((e) => e.type === "expense"));
    const prevExpenses = sumAmount(prev.filter((e) => e.type === "expense"));
    const margin = revenue > 0 ? ((revenue - expenses) / revenue) * 100 : null;

    const overdue = snap.entries.filter(
      (e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) < day,
    );
    const delinquency = sumAmount(overdue);

    if (rules['delinquency'] && delinquency > s.critical_delinquency_amount) {
      drafts.push({
        dedupe_key: "delinquency-total",
        title: "Inadimplência acima do limite configurado",
        description: `Cobranças vencidas somam ${round2(delinquency)} (limite ${s.critical_delinquency_amount}).`,
        category: "financeiro",
        severity: "critical",
        impact_value: round2(delinquency),
        reason: "Σ receitas vencidas não pagas > limite configurado",
        recommended_action: "Priorizar régua de cobrança dos maiores vencidos.",
      });
    }

    if (rules['margin'] && margin !== null && margin < s.min_margin_pct) {
      drafts.push({
        dedupe_key: `margin-${start}`,
        title: "Margem abaixo do mínimo",
        description: `Margem do mês em ${round2(margin)}%, abaixo do mínimo de ${s.min_margin_pct}%.`,
        category: "financeiro",
        severity: "high",
        impact_value: round2(revenue - expenses),
        reason: "Lucro ÷ Receita < margem mínima configurada",
        recommended_action: "Revisar despesas do mês e precificação dos contratos.",
      });
    }

    if (rules['expense_growth'] && prevExpenses > 0) {
      const g = ((expenses - prevExpenses) / prevExpenses) * 100;
      if (g > s.expense_growth_alert_pct) {
        drafts.push({
          dedupe_key: `expense-growth-${start}`,
          title: "Despesas cresceram acima do esperado",
          description: `Despesas subiram ${round2(g)}% em relação ao mês anterior.`,
          category: "financeiro",
          severity: "medium",
          impact_value: round2(expenses - prevExpenses),
          reason: "Variação de despesas > limite configurado",
          recommended_action: "Auditar as maiores despesas novas do mês.",
        });
      }
    }

    if (rules['mrr_drop']) {
      const mrrNow = mrrAt(snap.contracts, day);
      const mrrPrev = mrrAt(snap.contracts, prevEnd);
      if (mrrPrev > 0) {
        const drop = ((mrrPrev - mrrNow) / mrrPrev) * 100;
        if (drop > s.mrr_drop_alert_pct) {
          drafts.push({
            dedupe_key: `mrr-drop-${start}`,
            title: "Queda relevante de MRR",
            description: `MRR caiu ${round2(drop)}% em relação ao mês anterior.`,
            category: "gestao",
            severity: "high",
            impact_value: round2(mrrPrev - mrrNow),
            reason: "Variação negativa do MRR > limite configurado",
            recommended_action: "Verificar contratos cancelados e retenção da carteira.",
          });
        }
      }
    }

    if (rules['concentration']) {
      const yearStart = monthStart(shiftMonth(ref, -11));
      const yearIncome = snap.entries.filter((e) => e.type === "income" && e.status !== "cancelled" && String(e.competence_date) >= yearStart);
      const total = sumAmount(yearIncome);
      const byClient = new Map<string, number>();
      for (const e of yearIncome) if (e.client_id) byClient.set(e.client_id, (byClient.get(e.client_id) ?? 0) + num(e.amount));
      for (const [clientId, value] of byClient) {
        const share = total > 0 ? (value / total) * 100 : 0;
        if (share > s.max_concentration_pct) {
          const name = snap.clients.find((c) => c.id === clientId)?.name ?? "Cliente";
          drafts.push({
            dedupe_key: `concentration-${clientId}`,
            title: `Concentração de receita em ${name}`,
            description: `${name} representa ${round2(share)}% da receita dos últimos 12 meses.`,
            category: "clientes",
            severity: "medium",
            impact_value: round2(value),
            reason: "Participação do cliente > concentração máxima configurada",
            recommended_action: "Diversificar a carteira e reforçar a retenção desta conta.",
            entity_type: "client",
            entity_id: clientId,
          });
        }
      }
    }

    if (rules['contract_expiring']) {
      const limit = addDays(s.contract_warning_days);
      for (const c of snap.contracts.filter((c) => c.status === "active" && c.end_date && String(c.end_date) >= day && String(c.end_date) <= limit)) {
        const name = snap.clients.find((x) => x.id === c.client_id)?.name ?? "Cliente";
        drafts.push({
          dedupe_key: `contract-expiring-${c.id}`,
          title: `Contrato de ${name} próximo do vencimento`,
          description: `Encerra em ${String(c.end_date)} com valor de ${round2(num(c.amount))}.`,
          category: "clientes",
          severity: "medium",
          impact_value: round2(num(c.amount)),
          reason: "Contrato ativo dentro da janela de aviso configurada",
          recommended_action: "Iniciar conversa de renovação com o cliente.",
          entity_type: "contract",
          entity_id: c.id,
        });
      }
    }

    if (rules['negative_cash']) {
      const initialBalance = snap.accounts.filter((a) => a.active !== false).reduce((a, x) => a + num(x.initial_balance), 0);
      const paidIn = sumPaid(snap.entries.filter((e) => e.type === "income" && e.status === "paid"));
      const paidOut = sumPaid(snap.entries.filter((e) => e.type === "expense" && e.status === "paid"));
      const openIn = sumAmount(snap.entries.filter((e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) <= addDays(90)));
      const openOut = sumAmount(snap.entries.filter((e) => e.type === "expense" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) <= addDays(90)));
      const projected = initialBalance + paidIn - paidOut + openIn - openOut;
      if (projected < 0) {
        drafts.push({
          dedupe_key: "cash-negative-90",
          title: "Caixa projetado negativo em 90 dias",
          description: `Projeção de ${round2(projected)} considerando cobranças e despesas já lançadas.`,
          category: "financeiro",
          severity: "critical",
          impact_value: round2(projected),
          reason: "Saldo + entradas previstas − saídas previstas < 0",
          recommended_action: "Antecipar recebíveis ou renegociar prazos de pagamento.",
        });
      }
    }

    if (rules['churn_risk']) {
      const warnDate = addDays(s.contract_warning_days);
      for (const client of snap.clients.filter((c) => c.status === "active")) {
        const entries = snap.entries.filter((e) => e.client_id === client.id);
        const clientOverdue = sumAmount(
          entries.filter((e) => e.type === "income" && e.status !== "paid" && e.status !== "cancelled" && e.due_date && String(e.due_date) < day),
        );
        const expiring = snap.contracts.some(
          (c) => c.client_id === client.id && c.status === "active" && c.end_date && String(c.end_date) >= day && String(c.end_date) <= warnDate,
        );
        if (clientOverdue > 0 && expiring) {
          drafts.push({
            dedupe_key: `churn-risk-${client.id}`,
            title: `Risco alto de churn: ${client.name}`,
            description: `Cliente com ${round2(clientOverdue)} vencidos e contrato próximo do encerramento.`,
            category: "clientes",
            severity: "high",
            impact_value: round2(clientOverdue),
            reason: "Inadimplência + contrato a vencer",
            recommended_action: "Contato imediato para regularizar e renovar.",
            entity_type: "client",
            entity_id: client.id,
          });
        }
      }
    }

    const { data: existing } = await supabase
      .from("sos_alerts")
      .select("id, dedupe_key")
      .eq("organization_id", orgId)
      .eq("status", "open");
    const openKeys = new Set((existing ?? []).map((a: any) => a.dedupe_key).filter(Boolean));

    const toInsert = drafts
      .filter((d) => !openKeys.has(d.dedupe_key))
      .map((d) => ({
        organization_id: orgId,
        status: "open",
        source: "intelligence",
        ...d,
      }));

    if (toInsert.length > 0) {
      const { error } = await supabase.from("sos_alerts").insert(toInsert);
      if (error) throw new Error(error.message);
      await supabase.from("audit_events").insert({
        organization_id: orgId,
        entity_type: "sos_alerts",
        event_type: "generated",
        description: `${toInsert.length} alerta(s) gerado(s) pela inteligência`,
        user_id: userId,
        metadata: { keys: toInsert.map((a) => a.dedupe_key) },
      });
    }

    // Fecha automaticamente alertas cuja condição não existe mais.
    const currentKeys = new Set(drafts.map((d) => d.dedupe_key));
    const stale = (existing ?? []).filter((a: any) => a.dedupe_key && !currentKeys.has(a.dedupe_key));
    if (stale.length > 0) {
      await supabase
        .from("sos_alerts")
        .update({ status: "resolved", resolved_at: new Date().toISOString() })
        .in("id", stale.map((a: any) => a.id));
    }

    return { evaluated: drafts.length, created: toInsert.length, autoResolved: stale.length };
  });

/* --------------------------------- METAS --------------------------------- */

export const listGoals = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const { data } = await supabase
      .from("finance_goals")
      .select("*")
      .eq("organization_id", orgId)
      .order("month", { ascending: false })
      .limit(24);
    return (data ?? []) as any[];
  });

export const saveGoal = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z
      .object({
        month: z.string(),
        revenue_goal: z.number().nullable().optional(),
        mrr_goal: z.number().nullable().optional(),
        profit_goal: z.number().nullable().optional(),
        margin_goal: z.number().nullable().optional(),
        new_clients_goal: z.number().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context as unknown as { supabase: Supa; userId: string };
    const orgId = await orgIdOf(supabase, userId);
    const month = `${data.month.slice(0, 7)}-01`;
    const { error } = await supabase
      .from("finance_goals")
      .upsert({ organization_id: orgId, ...data, month }, { onConflict: "organization_id,month" });
    if (error) throw new Error(error.message);
    await supabase.from("audit_events").insert({
      organization_id: orgId,
      entity_type: "finance_goals",
      entity_id: null,
      event_type: "updated",
      description: `Meta de ${month.slice(0, 7)} atualizada`,
      user_id: userId,
      metadata: data,
    });
    return { ok: true };
  });
