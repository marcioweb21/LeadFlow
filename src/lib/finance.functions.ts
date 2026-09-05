import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * ETAPA 2 — Financeiro operacional.
 * Todas as leituras/escritas usam o client autenticado (RLS por workspace).
 * Competência (competence_date) e caixa (paid_at) são sempre tratados separadamente.
 */

type Supa = { from: (t: string) => any; rpc: (f: string, a?: unknown) => any };

const DEFAULT_METHODS = ["PIX", "Transferência", "Boleto", "Cartão", "Dinheiro", "Débito automático"];

async function orgIdOf(supabase: Supa, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("organization_id").eq("id", userId).maybeSingle();
  if (!data?.organization_id) throw new Error("Workspace não encontrado");
  return data.organization_id as string;
}

type Row = any;
const arr = (value: unknown): Row[] => (value ?? []) as Row[];
const num = (v: unknown) => Number(v ?? 0);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (days: number) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const OPEN_STATUS = ["draft", "pending", "approved", "overdue", "partial"];

function monthRange(offset = 0) {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset + 1, 0));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

function previousWindow(start: string, end: string) {
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const span = Math.max(864e5, e - s + 864e5);
  return {
    start: new Date(s - span).toISOString().slice(0, 10),
    end: new Date(e - span).toISOString().slice(0, 10),
  };
}

const filtersSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  clientId: z.string().uuid().optional(),
  serviceId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  costCenterId: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  status: z.string().optional(),
  type: z.enum(["income", "expense"]).optional(),
  search: z.string().optional(),
  page: z.number().min(1).default(1),
  pageSize: z.number().min(5).max(200).default(25),
});

type FilterInput = {
  from?: string | undefined;
  to?: string | undefined;
  clientId?: string | undefined;
  serviceId?: string | undefined;
  categoryId?: string | undefined;
  costCenterId?: string | undefined;
  ownerId?: string | undefined;
  status?: string | undefined;
  type?: "income" | "expense" | undefined;
  search?: string | undefined;
};

function applyFilters(query: any, f: FilterInput, dateField = "competence_date") {
  let q = query;
  if (f.from) q = q.gte(dateField, f.from);
  if (f.to) q = q.lte(dateField, f.to);
  if (f.clientId) q = q.eq("client_id", f.clientId);
  if (f.serviceId) q = q.eq("service_id", f.serviceId);
  if (f.categoryId) q = q.eq("category_id", f.categoryId);
  if (f.costCenterId) q = q.eq("cost_center_id", f.costCenterId);
  if (f.ownerId) q = q.eq("owner_id", f.ownerId);
  if (f.status) q = q.eq("status", f.status);
  if (f.type) q = q.eq("type", f.type);
  if (f.search) q = q.ilike("description", `%${f.search}%`);
  return q;
}

async function ctx(context: unknown) {
  const { supabase, userId } = context as { supabase: Supa; userId: string };
  const orgId = await orgIdOf(supabase, userId);
  return { supabase, userId, orgId };
}

/** Marca cobranças vencidas antes de qualquer leitura crítica. */
async function refreshOverdue(supabase: Supa, orgId: string) {
  await supabase.rpc("mark_overdue_entries", { _org_id: orgId });
}

// ---------------------------------------------------------------- Overview

export const getFinanceOverview = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => filtersSchema.partial().parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);
    const range = monthRange();
    const start = data.from ?? range.start;
    const end = data.to ?? range.end;
    const prev = previousWindow(start, end);

    const select = "id, type, amount, paid_amount, status, competence_date, due_date, paid_at, client_id, service_id, category_id";
    const [{ data: current }, { data: previous }, { data: cashRows }, { data: clients }, { data: services }, { data: categories }] =
      await Promise.all([
        applyFilters(supabase.from("finance_entries").select(select).eq("organization_id", orgId), { ...data, from: start, to: end }),
        applyFilters(supabase.from("finance_entries").select(select).eq("organization_id", orgId), { ...data, from: prev.start, to: prev.end }),
        supabase
          .from("finance_payments")
          .select("amount, interest, fine, discount, paid_at, entry_id")
          .eq("organization_id", orgId)
          .gte("paid_at", new Date(new Date(start).getFullYear() - 1, 0, 1).toISOString().slice(0, 10)),
        supabase.from("clients").select("id, name").eq("organization_id", orgId),
        supabase.from("services").select("id, name").eq("organization_id", orgId),
        supabase.from("finance_categories").select("id, name").eq("organization_id", orgId),
      ]);

    const rows = arr(current);
    const income = rows.filter((r: any) => r.type === "income" && r.status !== "cancelled");
    const expense = rows.filter((r: any) => r.type === "expense" && r.status !== "cancelled");
    const sum = (list: any[], field: "amount" | "paid_amount" = "amount") =>
      list.reduce((a, r) => a + num(r[field]), 0);

    const forecast = sum(income);
    const received = sum(income.filter((r: any) => r.status === "paid" || r.status === "partial"), "paid_amount");
    const open = sum(income.filter((r: any) => OPEN_STATUS.includes(r.status))) - sum(income.filter((r: any) => r.status === "partial"), "paid_amount");
    const overdue = sum(income.filter((r: any) => r.status === "overdue"));
    const expenseTotal = sum(expense);
    const expensePaid = sum(expense.filter((r: any) => r.status === "paid"), "paid_amount");
    const result = received - expensePaid;

    const prevRows = arr(previous);
    const prevIncome = prevRows.filter((r: any) => r.type === "income" && r.status !== "cancelled");
    const prevReceived = sum(prevIncome.filter((r: any) => r.status === "paid" || r.status === "partial"), "paid_amount");
    const prevForecast = sum(prevIncome);
    const prevExpense = sum(prevRows.filter((r: any) => r.type === "expense" && r.status !== "cancelled"));
    const delta = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);

    // Saldo de caixa = tudo que já entrou menos tudo que já saiu (histórico completo).
    const [{ data: allPaid }, { data: accounts }] = await Promise.all([
      supabase
        .from("finance_entries")
        .select("type, paid_amount, interest, fine")
        .eq("organization_id", orgId)
        .in("status", ["paid", "partial"]),
      supabase.from("financial_accounts").select("initial_balance").eq("organization_id", orgId),
    ]);
    const cashIn = arr(allPaid)
      .filter((r: any) => r.type === "income")
      .reduce((a: number, r: any) => a + num(r.paid_amount) + num(r.interest) + num(r.fine), 0);
    const cashOut = arr(allPaid).filter((r: any) => r.type === "expense").reduce((a: number, r: any) => a + num(r.paid_amount), 0);
    const initial = arr(accounts).reduce((a: number, r: any) => a + num(r.initial_balance), 0);

    const nameOf = (list: any[] | null) => new Map(arr(list).map((r: any) => [r.id as string, r.name as string]));
    const clientName = nameOf(clients);
    const serviceName = nameOf(services);
    const categoryName = nameOf(categories);

    const groupBy = (list: any[], key: string, names: Map<string, string>) => {
      const acc = new Map<string, number>();
      for (const r of list) {
        const label = (r[key] && names.get(r[key])) || "Sem classificação";
        acc.set(label, (acc.get(label) ?? 0) + num(r.amount));
      }
      return Array.from(acc, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
    };

    // Série mensal: competência (previsto) x caixa (recebido)
    const series = new Map<string, { month: string; previsto: number; recebido: number; despesa: number; resultado: number }>();
    const bump = (month: string) =>
      series.get(month) ?? { month, previsto: 0, recebido: 0, despesa: 0, resultado: 0 };
    for (const r of rows) {
      const m = String(r.competence_date ?? "").slice(0, 7);
      if (!m) continue;
      const cur = bump(m);
      if (r.type === "income") cur.previsto += num(r.amount);
      else cur.despesa += num(r.amount);
      series.set(m, cur);
    }
    for (const p of cashRows ?? []) {
      const m = String(p.paid_at).slice(0, 7);
      const cur = bump(m);
      cur.recebido += num(p.amount);
      series.set(m, cur);
    }
    const seriesList = Array.from(series.values())
      .map((s) => ({ ...s, resultado: s.recebido - s.despesa }))
      .sort((a, b) => a.month.localeCompare(b.month));

    return {
      period: { start, end },
      kpis: {
        forecast,
        received,
        open,
        overdue,
        expenses: expenseTotal,
        expensePaid,
        cashBalance: initial + cashIn - cashOut,
        result,
        margin: received > 0 ? (result / received) * 100 : 0,
        deltas: {
          received: delta(received, prevReceived),
          forecast: delta(forecast, prevForecast),
          expenses: delta(expenseTotal, prevExpense),
        },
      },
      series: seriesList,
      expensesByCategory: groupBy(expense, "category_id", categoryName),
      revenueByService: groupBy(income, "service_id", serviceName),
      revenueByClient: groupBy(income, "client_id", clientName),
      overdueRows: income
        .filter((r: any) => r.status === "overdue")
        .map((r: any) => ({
          id: r.id as string,
          client: (r.client_id && clientName.get(r.client_id)) || "Sem cliente",
          amount: num(r.amount),
          dueDate: r.due_date as string,
        }))
        .sort((a: any, b: any) => b.amount - a.amount)
        .slice(0, 10),
      hasData: rows.length > 0,
    };
  });

// ---------------------------------------------------------------- Lançamentos

export const listEntries = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => filtersSchema.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);
    const fromIdx = (data.page - 1) * data.pageSize;

    let query = supabase
      .from("finance_entries")
      .select(
        "id, type, description, supplier, amount, paid_amount, status, competence_date, due_date, paid_at, payment_method, client_id, contract_id, service_id, category_id, cost_center_id, owner_id, is_recurring, recurrence, notes, attachment_url",
        { count: "exact" },
      )
      .eq("organization_id", orgId);
    query = applyFilters(query, data);

    const [{ data: rows, count, error }, refs] = await Promise.all([
      query.order("due_date", { ascending: false }).range(fromIdx, fromIdx + data.pageSize - 1),
      loadRefs(supabase, orgId),
    ]);
    if (error) throw new Error(error.message);

    return {
      rows: arr(rows).map((r: any) => ({
        ...r,
        amount: num(r.amount),
        paid_amount: r.paid_amount === null ? null : num(r.paid_amount),
        clientName: (r.client_id && refs.clients.find((c) => c.id === r.client_id)?.name) || null,
        categoryName: (r.category_id && refs.categories.find((c) => c.id === r.category_id)?.name) || null,
        ownerName: (r.owner_id && refs.profiles.find((p) => p.id === r.owner_id)?.name) || null,
      })),
      total: count ?? 0,
      page: data.page,
      pageSize: data.pageSize,
      refs,
    };
  });

async function loadRefs(supabase: Supa, orgId: string) {
  const [{ data: clients }, { data: services }, { data: categories }, { data: costCenters }, { data: contracts }, { data: accounts }, { data: profiles }, { data: methods }] =
    await Promise.all([
      supabase.from("clients").select("id, name").eq("organization_id", orgId).order("name"),
      supabase.from("services").select("id, name").eq("organization_id", orgId).order("name"),
      supabase.from("finance_categories").select("id, name, kind").eq("organization_id", orgId).order("name"),
      supabase.from("cost_centers").select("id, name").eq("organization_id", orgId).order("name"),
      supabase.from("contracts").select("id, client_id, service_id, amount, billing_day, billing_type, status").eq("organization_id", orgId),
      supabase.from("financial_accounts").select("id, name").eq("organization_id", orgId).order("name"),
      supabase.from("profiles").select("id, full_name, email"),
      supabase.from("payment_methods").select("id, name").eq("organization_id", orgId).order("name"),
    ]);
  return {
    clients: arr(clients) as { id: string; name: string }[],
    services: arr(services) as { id: string; name: string }[],
    categories: arr(categories) as { id: string; name: string; kind: string | null }[],
    costCenters: arr(costCenters) as { id: string; name: string }[],
    contracts: arr(contracts) as {
      id: string;
      client_id: string;
      service_id: string | null;
      amount: number;
      billing_day: number | null;
      billing_type: string;
      status: string;
    }[],
    accounts: arr(accounts) as { id: string; name: string }[],
    profiles: (arr(profiles) as any[]).map((p) => ({ id: p.id as string, name: (p.full_name || p.email || "—") as string })),
    methods: (arr(methods).length > 0
      ? (arr(methods) as any[]).map((m) => m.name as string)
      : DEFAULT_METHODS) as string[],
  };
}

const entryInput = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(["income", "expense"]),
  description: z.string().min(2),
  supplier: z.string().optional(),
  amount: z.number().positive(),
  client_id: z.string().uuid().optional().nullable(),
  contract_id: z.string().uuid().optional().nullable(),
  service_id: z.string().uuid().optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  cost_center_id: z.string().uuid().optional().nullable(),
  competence_date: z.string(),
  due_date: z.string(),
  status: z.enum(["draft", "pending", "approved", "paid", "overdue", "cancelled"]).default("pending"),
  payment_method: z.string().optional(),
  account_id: z.string().uuid().optional().nullable(),
  is_recurring: z.boolean().default(false),
  recurrence: z.string().optional(),
  notes: z.string().optional(),
  attachment_url: z.string().optional(),
});

export const upsertEntry = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => entryInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId, orgId } = await ctx(context);
    const { id, ...rest } = data;
    const record = {
      ...rest,
      organization_id: orgId,
      client_id: rest.client_id || null,
      contract_id: rest.contract_id || null,
      service_id: rest.service_id || null,
      category_id: rest.category_id || null,
      cost_center_id: rest.cost_center_id || null,
      account_id: rest.account_id || null,
      owner_id: userId,
    };
    if (id) {
      const { error } = await supabase.from("finance_entries").update(record).eq("id", id).eq("organization_id", orgId);
      if (error) throw new Error(error.message);
      return { id };
    }
    const { data: saved, error } = await supabase
      .from("finance_entries")
      .insert({ ...record, created_by: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: saved.id as string };
  });

export const duplicateEntry = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId, orgId } = await ctx(context);
    const { data: src, error } = await supabase
      .from("finance_entries")
      .select("*")
      .eq("id", data.id)
      .eq("organization_id", orgId)
      .maybeSingle();
    if (error || !src) throw new Error("Lançamento não encontrado");
    const {
      id: _id,
      created_at: _c,
      updated_at: _u,
      paid_at: _p,
      paid_amount: _pa,
      approved_at: _aa,
      approved_by: _ab,
      recurrence_group_id: _rg,
      ...clone
    } = src as Record<string, unknown>;
    const { error: insertError } = await supabase
      .from("finance_entries")
      .insert({ ...clone, status: "pending", created_by: userId, description: `${src.description} (cópia)` });
    if (insertError) throw new Error(insertError.message);
    return { ok: true };
  });

export const setEntryStatus = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.enum(["draft", "pending", "approved", "cancelled", "paid"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, orgId } = await ctx(context);
    const patch: Record<string, unknown> = { status: data.status };
    if (data.status === "approved") {
      patch['approved_by'] = userId;
      patch['approved_at'] = new Date().toISOString();
    }
    if (data.status === "cancelled") patch['cancelled_at'] = new Date().toISOString();
    const { error } = await supabase.from("finance_entries").update(patch).eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteEntry = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const { error } = await supabase.from("finance_entries").delete().eq("id", data.id).eq("organization_id", orgId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Registra um pagamento sem alterar silenciosamente o valor original da cobrança. */
export const registerPayment = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z
      .object({
        entryId: z.string().uuid(),
        amount: z.number().positive(),
        interest: z.number().min(0).default(0),
        fine: z.number().min(0).default(0),
        discount: z.number().min(0).default(0),
        paidAt: z.string(),
        method: z.string().optional(),
        accountId: z.string().uuid().optional().nullable(),
        notes: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, orgId } = await ctx(context);
    const { error } = await supabase.from("finance_payments").insert({
      organization_id: orgId,
      entry_id: data.entryId,
      amount: data.amount,
      interest: data.interest,
      fine: data.fine,
      discount: data.discount,
      paid_at: data.paidAt,
      method: data.method ?? null,
      account_id: data.accountId || null,
      notes: data.notes ?? null,
      created_by: userId,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listEntryPayments = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ entryId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const { data: rows, error } = await supabase
      .from("finance_payments")
      .select("id, amount, interest, fine, discount, paid_at, method, notes")
      .eq("organization_id", orgId)
      .eq("entry_id", data.entryId)
      .order("paid_at", { ascending: false });
    if (error) throw new Error(error.message);
    return arr(rows) as {
      id: string;
      amount: number;
      interest: number;
      fine: number;
      discount: number;
      paid_at: string;
      method: string | null;
      notes: string | null;
    }[];
  });

// ---------------------------------------------------------------- A receber

export const listReceivables = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => filtersSchema.partial().parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);
    const refs = await loadRefs(supabase, orgId);
    const month = monthRange();

    let query = supabase
      .from("finance_entries")
      .select("id, description, amount, paid_amount, status, due_date, client_id, contract_id, service_id, owner_id")
      .eq("organization_id", orgId)
      .eq("type", "income")
      .neq("status", "cancelled");
    if (data.clientId) query = query.eq("client_id", data.clientId);
    if (data.ownerId) query = query.eq("owner_id", data.ownerId);
    if (data.status) query = query.eq("status", data.status);
    const { data: rows, error } = await query.order("due_date");
    if (error) throw new Error(error.message);

    const t = today();
    const list = arr(rows).map((r: any) => {
      const days = r.due_date ? Math.round((new Date(r.due_date).getTime() - new Date(t).getTime()) / 864e5) : 0;
      return {
        id: r.id as string,
        description: r.description as string,
        client: (r.client_id && refs.clients.find((c) => c.id === r.client_id)?.name) || "Sem cliente",
        clientId: r.client_id as string | null,
        contractId: r.contract_id as string | null,
        amount: num(r.amount),
        paid: num(r.paid_amount),
        dueDate: r.due_date as string,
        days,
        status: r.status as string,
        owner: (r.owner_id && refs.profiles.find((p) => p.id === r.owner_id)?.name) || "—",
      };
    });

    const openList = list.filter((r) => r.status !== "paid");
    const receivedMonth = list.filter(
      (r) => r.status === "paid" && r.dueDate >= month.start && r.dueDate <= month.end,
    );

    return {
      rows: list,
      cards: {
        total: openList.reduce((a, r) => a + r.amount - r.paid, 0),
        dueToday: openList.filter((r) => r.days === 0).reduce((a, r) => a + r.amount, 0),
        next7: openList.filter((r) => r.days > 0 && r.days <= 7).reduce((a, r) => a + r.amount, 0),
        next30: openList.filter((r) => r.days > 0 && r.days <= 30).reduce((a, r) => a + r.amount, 0),
        overdue: openList.filter((r) => r.days < 0).reduce((a, r) => a + r.amount - r.paid, 0),
        receivedMonth: receivedMonth.reduce((a, r) => a + r.paid, 0),
      },
      refs,
    };
  });

// ---------------------------------------------------------------- Inadimplência

export const listDelinquency = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);
    const refs = await loadRefs(supabase, orgId);

    const { data: rows, error } = await supabase
      .from("finance_entries")
      .select("id, description, amount, paid_amount, due_date, client_id, owner_id, status")
      .eq("organization_id", orgId)
      .eq("type", "income")
      .in("status", ["overdue", "partial"])
      .lt("due_date", today())
      .order("due_date");
    if (error) throw new Error(error.message);

    const t = new Date(today()).getTime();
    const list = arr(rows).map((r: any) => {
      const daysLate = Math.max(0, Math.round((t - new Date(r.due_date).getTime()) / 864e5));
      const bucket =
        daysLate <= 7 ? "1-7" : daysLate <= 15 ? "8-15" : daysLate <= 30 ? "16-30" : daysLate <= 60 ? "31-60" : "60+";
      const level = daysLate <= 15 ? "ATENÇÃO" : daysLate <= 30 ? "RISCO" : "CRÍTICO";
      return {
        id: r.id as string,
        description: r.description as string,
        client: (r.client_id && refs.clients.find((c) => c.id === r.client_id)?.name) || "Sem cliente",
        clientId: r.client_id as string | null,
        amount: num(r.amount) - num(r.paid_amount),
        dueDate: r.due_date as string,
        daysLate,
        bucket,
        level,
        owner: (r.owner_id && refs.profiles.find((p) => p.id === r.owner_id)?.name) || "—",
      };
    });

    const buckets = ["1-7", "8-15", "16-30", "31-60", "60+"].map((b) => ({
      bucket: b,
      count: list.filter((r) => r.bucket === b).length,
      value: list.filter((r) => r.bucket === b).reduce((a, r) => a + r.amount, 0),
    }));

    return {
      rows: list,
      kpis: {
        total: list.reduce((a, r) => a + r.amount, 0),
        count: list.length,
        clients: new Set(list.map((r) => r.clientId).filter(Boolean)).size,
        biggest: list.reduce((a, r) => Math.max(a, r.amount), 0),
        avgDays: list.length > 0 ? list.reduce((a, r) => a + r.daysLate, 0) / list.length : 0,
      },
      buckets,
    };
  });

// ---------------------------------------------------------------- Fluxo de caixa

export const getCashFlow = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z.object({ granularity: z.enum(["day", "week", "month"]).default("month"), months: z.number().default(6) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);

    const [{ data: paidEntries }, { data: future }, { data: accounts }] = await Promise.all([
      supabase
        .from("finance_entries")
        .select("type, paid_amount, interest, fine, paid_at")
        .eq("organization_id", orgId)
        .in("status", ["paid", "partial"])
        .not("paid_at", "is", null),
      supabase
        .from("finance_entries")
        .select("type, amount, paid_amount, due_date, status")
        .eq("organization_id", orgId)
        .in("status", OPEN_STATUS),
      supabase.from("financial_accounts").select("id, name, initial_balance").eq("organization_id", orgId),
    ]);

    const key = (iso: string) => {
      const d = new Date(iso);
      if (data.granularity === "day") return iso.slice(0, 10);
      if (data.granularity === "week") {
        const first = new Date(d);
        first.setDate(d.getDate() - d.getDay());
        return first.toISOString().slice(0, 10);
      }
      return iso.slice(0, 7);
    };

    const real = new Map<string, { period: string; entradas: number; saidas: number }>();
    for (const r of paidEntries ?? []) {
      const k = key(String(r.paid_at).slice(0, 10));
      const cur = real.get(k) ?? { period: k, entradas: 0, saidas: 0 };
      if (r.type === "income") cur.entradas += num(r.paid_amount) + num(r.interest) + num(r.fine);
      else cur.saidas += num(r.paid_amount);
      real.set(k, cur);
    }

    const projected = new Map<string, { period: string; entradas: number; saidas: number }>();
    for (const r of future ?? []) {
      if (!r.due_date) continue;
      const k = key(String(r.due_date));
      const cur = projected.get(k) ?? { period: k, entradas: 0, saidas: 0 };
      const pending = num(r.amount) - num(r.paid_amount);
      if (r.type === "income") cur.entradas += pending;
      else cur.saidas += pending;
      projected.set(k, cur);
    }

    const initial = arr(accounts).reduce((a: number, r: any) => a + num(r.initial_balance), 0);
    const realList = Array.from(real.values()).sort((a, b) => a.period.localeCompare(b.period));
    let running = initial;
    const realWithBalance = realList.map((r) => {
      const saldoInicial = running;
      running = saldoInicial + r.entradas - r.saidas;
      return { ...r, saldoInicial, saldoFinal: running };
    });

    const projectedList = Array.from(projected.values()).sort((a, b) => a.period.localeCompare(b.period));
    let projRunning = running;
    const projectedWithBalance = projectedList.map((r) => {
      const saldoInicial = projRunning;
      projRunning = saldoInicial + r.entradas - r.saidas;
      return { ...r, saldoInicial, saldoFinal: projRunning };
    });

    return {
      currentBalance: running,
      projectedBalance: projRunning,
      upcomingIn: projectedList.reduce((a, r) => a + r.entradas, 0),
      upcomingOut: projectedList.reduce((a, r) => a + r.saidas, 0),
      real: realWithBalance,
      projected: projectedWithBalance,
      accounts: arr(accounts) as { id: string; name: string; initial_balance: number }[],
    };
  });

// ---------------------------------------------------------------- Clientes (visão financeira)

export const listClientFinance = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, orgId } = await ctx(context);
    await refreshOverdue(supabase, orgId);
    const [{ data: clients }, { data: entries }, { data: contracts }] = await Promise.all([
      supabase.from("clients").select("id, name, status").eq("organization_id", orgId).order("name"),
      supabase
        .from("finance_entries")
        .select("client_id, type, amount, paid_amount, status")
        .eq("organization_id", orgId)
        .neq("status", "cancelled"),
      supabase.from("contracts").select("client_id, amount, billing_type, status").eq("organization_id", orgId),
    ]);

    const monthly: Record<string, number> = { monthly: 1, quarterly: 1 / 3, semiannual: 1 / 6, annual: 1 / 12, one_off: 0 };
    return arr(clients).map((c: any) => {
      const rows = arr(entries).filter((e: any) => e.client_id === c.id);
      const income = rows.filter((e: any) => e.type === "income");
      const revenue = income.reduce((a: number, e: any) => a + num(e.amount), 0);
      const received = income.reduce((a: number, e: any) => a + num(e.paid_amount), 0);
      const overdue = income
        .filter((e: any) => e.status === "overdue" || e.status === "partial")
        .reduce((a: number, e: any) => a + num(e.amount) - num(e.paid_amount), 0);
      const expenses = rows.filter((e: any) => e.type === "expense").reduce((a: number, e: any) => a + num(e.amount), 0);
      const mrr = arr(contracts)
        .filter((k: any) => k.client_id === c.id && k.status === "active")
        .reduce((a: number, k: any) => a + num(k.amount) * (monthly[k.billing_type] ?? 0), 0);
      return {
        id: c.id as string,
        name: c.name as string,
        status: c.status as string,
        mrr,
        revenue,
        received,
        open: revenue - received - overdue,
        overdue,
        expenses,
        result: received - expenses,
        financialStatus: overdue > 0 ? "Inadimplente" : received > 0 ? "Em dia" : "Sem movimento",
      };
    });
  });

export const getClientFinance = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ clientId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const [{ data: client }, { data: entries }, { data: contracts }, { data: payments }, { data: events }] =
      await Promise.all([
        supabase.from("clients").select("id, name, status").eq("organization_id", orgId).eq("id", data.clientId).maybeSingle(),
        supabase
          .from("finance_entries")
          .select("id, type, description, amount, paid_amount, status, competence_date, due_date, paid_at")
          .eq("organization_id", orgId)
          .eq("client_id", data.clientId)
          .order("due_date", { ascending: false }),
        supabase
          .from("contracts")
          .select("id, status, amount, billing_type, start_date, end_date")
          .eq("organization_id", orgId)
          .eq("client_id", data.clientId),
        supabase
          .from("finance_payments")
          .select("id, amount, paid_at, method, entry_id")
          .eq("organization_id", orgId)
          .order("paid_at", { ascending: false })
          .limit(200),
        supabase
          .from("audit_events")
          .select("id, entity_type, event_type, description, created_at")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);
    if (!client) throw new Error("Cliente não encontrado");

    const rows = arr(entries);
    const income = rows.filter((r: any) => r.type === "income" && r.status !== "cancelled");
    const entryIds = new Set(rows.map((r: any) => r.id));
    const clientPayments = arr(payments).filter((p: any) => entryIds.has(p.entry_id));
    const revenue = income.reduce((a: number, r: any) => a + num(r.amount), 0);
    const received = income.reduce((a: number, r: any) => a + num(r.paid_amount), 0);
    const overdue = income
      .filter((r: any) => r.status === "overdue" || r.status === "partial")
      .reduce((a: number, r: any) => a + num(r.amount) - num(r.paid_amount), 0);

    const history = new Map<string, number>();
    for (const p of clientPayments) {
      const m = String(p.paid_at).slice(0, 7);
      history.set(m, (history.get(m) ?? 0) + num(p.amount));
    }

    const avgDays =
      clientPayments.length > 0
        ? clientPayments.reduce((a: number, p: any) => {
            const entry = rows.find((r: any) => r.id === p.entry_id);
            if (!entry?.due_date) return a;
            return a + (new Date(p.paid_at).getTime() - new Date(entry.due_date).getTime()) / 864e5;
          }, 0) / clientPayments.length
        : 0;

    return {
      client: { id: client.id as string, name: client.name as string, status: client.status as string },
      kpis: {
        revenue,
        received,
        open: revenue - received - overdue,
        overdue,
        lastPayment: (clientPayments[0]?.paid_at as string) ?? null,
        nextDue: (income.filter((r: any) => r.status !== "paid").sort((a: any, b: any) => String(a.due_date).localeCompare(String(b.due_date)))[0]?.due_date as string) ?? null,
        avgPaymentDays: avgDays,
        activeContracts: arr(contracts).filter((c: any) => c.status === "active").length,
      },
      entries: rows.map((r: any) => ({ ...r, amount: num(r.amount), paid_amount: num(r.paid_amount) })),
      contracts: arr(contracts) as any[],
      history: Array.from(history, ([month, value]) => ({ month, value })).sort((a, b) => a.month.localeCompare(b.month)),
      timeline: arr(events) as { id: string; entity_type: string; event_type: string; description: string | null; created_at: string }[],
    };
  });

// ---------------------------------------------------------------- Contratos → cobranças

export const generateContractCharges = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z.object({ contractId: z.string().uuid().optional(), months: z.number().min(1).max(12).default(3) }).parse(input ?? {}),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, orgId } = await ctx(context);
    let query = supabase
      .from("contracts")
      .select("id, client_id, service_id, amount, billing_day, billing_type, start_date, end_date, status")
      .eq("organization_id", orgId)
      .eq("status", "active");
    if (data.contractId) query = query.eq("id", data.contractId);
    const { data: contracts, error } = await query;
    if (error) throw new Error(error.message);

    const stepMonths: Record<string, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };
    const now = new Date();
    const rows: Record<string, unknown>[] = [];

    for (const c of contracts ?? []) {
      const step = stepMonths[c.billing_type as string];
      if (!step) continue; // pontual não gera recorrência
      for (let i = 0; i < data.months; i += step) {
        const ref = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
        const day = Math.min(c.billing_day ?? 5, 28);
        const due = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), day)).toISOString().slice(0, 10);
        const competence = ref.toISOString().slice(0, 10);
        // Contrato encerrado não gera cobranças após o término.
        if (c.end_date && due > c.end_date) continue;
        if (c.start_date && due < c.start_date) continue;
        rows.push({
          organization_id: orgId,
          type: "income",
          description: "Cobrança de contrato",
          amount: c.amount,
          client_id: c.client_id,
          contract_id: c.id,
          service_id: c.service_id,
          competence_date: competence,
          due_date: due,
          status: "pending",
          is_recurring: true,
          recurrence: c.billing_type,
          recurrence_group_id: c.id,
          created_by: userId,
          owner_id: userId,
        });
      }
    }

    if (rows.length === 0) return { created: 0 };
    // O índice único (recurrence_group_id, competence_date) impede duplicar cobranças.
    const { data: inserted, error: insertError } = await supabase
      .from("finance_entries")
      .upsert(rows, { onConflict: "recurrence_group_id,competence_date", ignoreDuplicates: true })
      .select("id");
    if (insertError) throw new Error(insertError.message);
    return { created: arr(inserted).length };
  });

// ---------------------------------------------------------------- Config: contas, métodos, categorias

export const listFinanceConfig = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, orgId } = await ctx(context);
    const [{ data: accounts }, { data: methods }, { data: categories }] = await Promise.all([
      supabase.from("financial_accounts").select("id, name, institution, type, initial_balance, active").eq("organization_id", orgId).order("name"),
      supabase.from("payment_methods").select("id, name, active").eq("organization_id", orgId).order("name"),
      supabase.from("finance_categories").select("id, name, kind").eq("organization_id", orgId).order("name"),
    ]);
    return {
      accounts: arr(accounts) as { id: string; name: string; institution: string | null; type: string; initial_balance: number; active: boolean }[],
      methods: arr(methods) as { id: string; name: string; active: boolean }[],
      categories: arr(categories) as { id: string; name: string; kind: string | null }[],
      defaultMethods: DEFAULT_METHODS,
    };
  });

export const upsertAccount = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().min(2),
        institution: z.string().optional(),
        type: z.string().default("checking"),
        initial_balance: z.number().default(0),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const { id, ...rest } = data;
    const { error } = id
      ? await supabase.from("financial_accounts").update(rest).eq("id", id).eq("organization_id", orgId)
      : await supabase.from("financial_accounts").insert({ ...rest, organization_id: orgId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const upsertPaymentMethod = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ name: z.string().min(2) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const { error } = await supabase
      .from("payment_methods")
      .upsert({ organization_id: orgId, name: data.name }, { onConflict: "organization_id,name", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const upsertFinanceCategory = createServerFn({ method: "POST" })
  .middleware([requireModule("finance")])
  .inputValidator((input) =>
    z.object({ name: z.string().min(2), kind: z.enum(["income", "expense"]).default("expense") }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const { error } = await supabase.from("finance_categories").insert({ ...data, organization_id: orgId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------------------------------------------------------------- Aprovações e timeline

export const listApprovals = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, orgId } = await ctx(context);
    const refs = await loadRefs(supabase, orgId);
    const { data: rows, error } = await supabase
      .from("finance_entries")
      .select("id, type, description, amount, status, due_date, created_by, approved_by, approved_at, created_at, supplier")
      .eq("organization_id", orgId)
      .in("status", ["draft", "pending", "approved", "cancelled"])
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const nameOf = (id: string | null) => (id ? (refs.profiles.find((p) => p.id === id)?.name ?? "—") : "—");
    return arr(rows).map((r: any) => ({
      id: r.id as string,
      type: r.type as string,
      description: r.description as string,
      supplier: r.supplier as string | null,
      amount: num(r.amount),
      status: r.status as string,
      dueDate: r.due_date as string,
      requester: nameOf(r.created_by),
      approver: nameOf(r.approved_by),
      approvedAt: r.approved_at as string | null,
      createdAt: r.created_at as string,
    }));
  });

export const listFinanceTimeline = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .inputValidator((input) => z.object({ limit: z.number().default(80) }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, orgId } = await ctx(context);
    const refs = await loadRefs(supabase, orgId);
    const { data: rows, error } = await supabase
      .from("audit_events")
      .select("id, entity_type, entity_id, event_type, description, metadata, created_at, user_id")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(data.limit);
    if (error) throw new Error(error.message);
    return arr(rows).map((r: any) => ({
      id: r.id as string,
      entityType: r.entity_type as string,
      eventType: r.event_type as string,
      description: (r.description as string | null) ?? null,
      createdAt: r.created_at as string,
      user: r.user_id ? (refs.profiles.find((p) => p.id === r.user_id)?.name ?? "—") : "Sistema",
    }));
  });

export const financeQuickRanges = { monthRange, addDays };

// ---------------------------------------------------------------- Churn financeiro

export const getChurnOverview = createServerFn({ method: "GET" })
  .middleware([requireModule("finance")])
  .handler(async ({ context }) => {
    const { supabase, orgId } = await ctx(context);
    const [{ data: clients }, { data: contracts }, { data: entries }] = await Promise.all([
      supabase
        .from("clients")
        .select("id, name, status, started_at, ended_at, churn_reason, end_type")
        .eq("organization_id", orgId),
      supabase.from("contracts").select("id, client_id, amount, billing_type, status, cancelled_at, cancel_reason").eq("organization_id", orgId),
      supabase
        .from("finance_entries")
        .select("client_id, type, paid_amount, status")
        .eq("organization_id", orgId)
        .in("status", ["paid", "partial"]),
    ]);

    const monthly: Record<string, number> = { monthly: 1, quarterly: 1 / 3, semiannual: 1 / 6, annual: 1 / 12, one_off: 0 };
    const mrrOf = (clientId: string, status?: string) =>
      arr(contracts)
        .filter((c: any) => c.client_id === clientId && (status ? c.status === status : true))
        .reduce((a: number, c: any) => a + num(c.amount) * (monthly[c.billing_type] ?? 0), 0);

    const active = arr(clients).filter((c: any) => c.status === "active");
    const lost = arr(clients).filter((c: any) => c.ended_at);
    const lostMrr = lost.reduce((a: number, c: any) => a + mrrOf(c.id), 0);
    const activeMrr = active.reduce((a: number, c: any) => a + mrrOf(c.id, "active"), 0);

    const reasons = new Map<string, number>();
    for (const c of lost) {
      const key = (c.churn_reason as string) || "Não informado";
      reasons.set(key, (reasons.get(key) ?? 0) + 1);
    }

    const revenueOf = (clientId: string) =>
      arr(entries)
        .filter((e: any) => e.client_id === clientId && e.type === "income")
        .reduce((a: number, e: any) => a + num(e.paid_amount), 0);

    const byMonth = new Map<string, number>();
    for (const c of lost) {
      const m = String(c.ended_at).slice(0, 7);
      byMonth.set(m, (byMonth.get(m) ?? 0) + 1);
    }

    return {
      kpis: {
        activeClients: active.length,
        lostClients: lost.length,
        churnRate: active.length + lost.length > 0 ? (lost.length / (active.length + lost.length)) * 100 : 0,
        lostMrr,
        activeMrr,
        avgLifetimeMonths:
          lost.length > 0
            ? lost.reduce((a: number, c: any) => {
                if (!c.started_at || !c.ended_at) return a;
                return a + (new Date(c.ended_at).getTime() - new Date(c.started_at).getTime()) / (30 * 864e5);
              }, 0) / lost.length
            : 0,
      },
      reasons: Array.from(reasons, ([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
      series: Array.from(byMonth, ([month, value]) => ({ month, value })).sort((a, b) => a.month.localeCompare(b.month)),
      rows: lost
        .map((c: any) => ({
          id: c.id as string,
          name: c.name as string,
          endedAt: c.ended_at as string,
          reason: (c.churn_reason as string) || "Não informado",
          endType: (c.end_type as string) || "—",
          lostMrr: mrrOf(c.id),
          totalRevenue: revenueOf(c.id),
        }))
        .sort((a, b) => String(b.endedAt).localeCompare(String(a.endedAt))),
    };
  });
