/** Relatórios da camada de gestão (Etapa 3) — apenas leitura e agregação. */
import { daysBetween, monthlyValue, variation } from "./calc";
import { activeClients, clientRisk, financeTotals, isRecurringService, loadSnapshot, monthlySeries, mrrOf, resolveRange, riskBoard, type Snapshot } from "./queries.server";

type Input = { period: string; from?: string | undefined; to?: string | undefined };

async function snapshotOf(supabase: any, orgId: string, input: Input) {
  const range = resolveRange(input.period, { ...(input.from ? { from: input.from } : {}), ...(input.to ? { to: input.to } : {}) });
  return loadSnapshot(supabase, orgId, range);
}

const inRange = (d: string | null | undefined, from: string, to: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;

function clientMovement(snap: Snapshot, from: string, to: string) {
  const started = snap.clients.filter((c) => inRange(c.started_at, from, to));
  const ended = snap.clients.filter((c) => inRange(c.ended_at, from, to));
  const churned = ended.filter((c) => c.end_type !== "concluido");
  return { started, ended, churned };
}

function mrrMovement(snap: Snapshot, from: string, to: string) {
  const recurring = snap.services.filter(isRecurringService);
  const added = recurring.filter((s) => inRange(s.created_at, from, to));
  const lost = recurring.filter((s) => inRange(s.ended_at, from, to));
  return {
    newMrr: added.reduce((sum, s) => sum + monthlyValue(Number(s.value ?? 0), "monthly"), 0),
    lostMrr: lost.reduce((sum, s) => sum + monthlyValue(Number(s.value ?? 0), "monthly"), 0),
    addedCount: added.length,
    lostCount: lost.length,
  };
}

function operationHealth(snap: Snapshot) {
  const nowIso = new Date().toISOString();
  const projects = snap.projects.filter((p) => !p.archived_at && !p.completed_at);
  const lateProjects = projects.filter((p) => p.due_on && p.due_on < snap.today);
  const soonProjects = projects.filter((p) => p.due_on && p.due_on >= snap.today && daysBetween(snap.today, p.due_on) <= 7);
  const openTasks = snap.tasks.filter((t) => t.status === "pending");
  const lateTasks = openTasks.filter((t) => t.due_at && t.due_at < nowIso);

  const byStatus = new Map<string, { status: string; count: number; oldestDays: number }>();
  for (const p of projects) {
    const key = String(p.status ?? "sem_status");
    const entry = byStatus.get(key) ?? { status: key, count: 0, oldestDays: 0 };
    entry.count += 1;
    byStatus.set(key, entry);
  }

  const criticalClients = new Set([
    ...lateProjects.map((p) => p.client_id),
    ...lateTasks.map((t) => t.client_id),
  ].filter(Boolean));

  return {
    activeProjects: projects.length,
    lateProjects: lateProjects.length,
    soonProjects: soonProjects.length,
    openTasks: openTasks.length,
    lateTasks: lateTasks.length,
    criticalClients: criticalClients.size,
    bottlenecks: [...byStatus.values()].sort((a, b) => b.count - a.count).slice(0, 6),
  };
}

export async function buildBusinessOverview(supabase: any, orgId: string, input: Input) {
  const snap = await snapshotOf(supabase, orgId, input);
  const { range } = snap;
  const current = financeTotals(snap, range.from, range.to);
  const previous = financeTotals(snap, range.prevFrom, range.prevTo);
  const mrr = mrrOf(snap);
  const movement = clientMovement(snap, range.from, range.to);
  const prevMovement = clientMovement(snap, range.prevFrom, range.prevTo);
  const mrrMove = mrrMovement(snap, range.from, range.to);
  const active = activeClients(snap);
  const risks = riskBoard(snap);

  const recurringRevenueIds = new Set(snap.services.filter(isRecurringService).map((s) => s.id));
  const scopedIncome = snap.entries.filter((e) => e.type === "income" && e.status === "paid" && inRange(e.competence_date, range.from, range.to));
  const recurringRevenue = scopedIncome.filter((e) => e.is_recurring || (e.service_id && recurringRevenueIds.has(e.service_id))).reduce((s, e) => s + e.amount, 0);
  const oneOffRevenue = current.revenue - recurringRevenue;

  const byCategory = new Map<string, number>();
  for (const e of scopedIncome) {
    const name = snap.categories.find((c) => c.id === e.category_id)?.name ?? "Sem categoria";
    byCategory.set(name, (byCategory.get(name) ?? 0) + e.amount);
  }

  const byClient = new Map<string, number>();
  for (const e of scopedIncome) {
    if (!e.client_id) continue;
    byClient.set(e.client_id, (byClient.get(e.client_id) ?? 0) + e.amount);
  }
  const topClients = [...byClient.entries()]
    .map(([id, value]) => ({ id, name: snap.clients.find((c) => c.id === id)?.name ?? "Cliente", value, share: current.revenue ? (value / current.revenue) * 100 : 0 }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
  const concentration = topClients.reduce((s, c) => s + c.share, 0);

  const churnRate = active.length + movement.churned.length ? (movement.churned.length / (active.length + movement.churned.length)) * 100 : 0;
  const prevChurnRate =
    active.length + prevMovement.churned.length ? (prevMovement.churned.length / (active.length + prevMovement.churned.length)) * 100 : 0;

  const goalMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const goal = snap.goals.find((g) => String(g.month).slice(0, 10) === goalMonth) ?? null;

  const insights: string[] = [];
  const revVar = variation(current.revenue, previous.revenue);
  if (revVar !== null && mrrMove.newMrr >= 0) {
    if (revVar > 0 && recurringRevenue < oneOffRevenue)
      insights.push(
        `Sua receita variou ${revVar.toFixed(1)}% no período, mas a maior parte veio de projetos pontuais (${Math.round((oneOffRevenue / (current.revenue || 1)) * 100)}%).`,
      );
  }
  if (mrrMove.newMrr || mrrMove.lostMrr)
    insights.push(`Você adicionou ${mrrMove.newMrr.toFixed(0)} de MRR e perdeu ${mrrMove.lostMrr.toFixed(0)}. Crescimento líquido de ${(mrrMove.newMrr - mrrMove.lostMrr).toFixed(0)}.`);
  if (concentration >= 40 && topClients.length)
    insights.push(`Os ${topClients.length} maiores clientes concentram ${concentration.toFixed(0)}% da receita do período.`);

  const riskTotal = risks.reduce((s, r) => s + r.mrr, 0);

  return {
    range,
    kpis: {
      revenue: { value: current.revenue, previous: previous.revenue, variation: variation(current.revenue, previous.revenue) },
      mrr: { value: mrr.value, hasClassification: mrr.hasClassification, services: mrr.services.length },
      result: { value: current.result, revenue: current.revenue, expenses: current.expenses, previous: previous.result },
      activeClients: { value: active.length, started: movement.started.length, ended: movement.ended.length },
      ticket: {
        portfolio: active.length ? mrr.value / active.length : 0,
        newSales: movement.started.length ? mrrMove.newMrr / movement.started.length : 0,
      },
      churn: { rate: churnRate, previousRate: prevChurnRate, clients: movement.churned.length, lostMrr: mrrMove.lostMrr },
    },
    series: monthlySeries(snap),
    revenueMix: { recurring: recurringRevenue, oneOff: oneOffRevenue },
    composition: [...byCategory.entries()].map(([name, value]) => ({ name, value, share: current.revenue ? (value / current.revenue) * 100 : 0 })).sort((a, b) => b.value - a.value),
    growth: {
      newClients: movement.started.length,
      endedClients: movement.ended.length,
      net: movement.started.length - movement.ended.length,
      newMrr: mrrMove.newMrr,
      lostMrr: mrrMove.lostMrr,
      netNewMrr: mrrMove.newMrr - mrrMove.lostMrr,
      clientsByMonth: range.months.map((m) => {
        const end = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
        const count = snap.clients.filter((c) => c.started_at && c.started_at.slice(0, 10) <= end && (!c.ended_at || c.ended_at.slice(0, 10) > end)).length;
        return { month: m, count };
      }),
    },
    operation: operationHealth(snap),
    attention: {
      riskRevenue: riskTotal,
      riskClients: risks.length,
      overdue: current.overdue,
      lateProjects: operationHealth(snap).lateProjects,
      churnedClients: movement.churned.length,
    },
    topClients,
    concentration,
    goal: goal ? { month: goalMonth, revenueGoal: Number(goal.revenue_goal ?? 0), mrrGoal: Number(goal.mrr_goal ?? 0), newClientsGoal: goal.new_clients_goal ?? 0 } : null,
    insights,
    hasFinanceData: snap.entries.length > 0,
  };
}

export async function buildRiskRevenue(supabase: any, orgId: string, input: Input) {
  const snap = await snapshotOf(supabase, orgId, input);
  const rows = riskBoard(snap).map((r) => ({
    ...r,
    owner: snap.profiles.find((p) => p.id === r.ownerId)?.full_name ?? null,
  }));
  return {
    rows,
    kpis: {
      revenueAtRisk: rows.reduce((s, r) => s + r.mrr + r.overdueAmount, 0),
      clients: rows.length,
      high: rows.filter((r) => r.level === "high").length,
      mrr: rows.reduce((s, r) => s + r.mrr, 0),
    },
  };
}

export async function buildPeople(supabase: any, orgId: string, input: Input) {
  const snap = await snapshotOf(supabase, orgId, input);
  const nowIso = new Date().toISOString();
  const members = snap.profiles.map((p) => {
    const clients = snap.clients.filter((c) => c.owner_id === p.id && !c.archived_at && c.status === "ativo");
    const projects = snap.projects.filter((pr) => pr.owner_id === p.id && !pr.archived_at && !pr.completed_at);
    const tasks = snap.tasks.filter((t) => t.assigned_to === p.id);
    const open = tasks.filter((t) => t.status === "pending");
    const late = open.filter((t) => t.due_at && t.due_at < nowIso);
    const done = tasks.filter((t) => t.status === "done" && inRange(t.completed_at, snap.range.from, snap.range.to));
    const loadScore = open.length + projects.length * 2 + late.length * 2;
    const load = loadScore > 24 ? "alta" : loadScore > 10 ? "moderada" : "baixa";
    return {
      id: p.id,
      name: p.full_name ?? p.email,
      email: p.email,
      clients: clients.length,
      projects: projects.length,
      openTasks: open.length,
      lateTasks: late.length,
      doneTasks: done.length,
      load,
      upcoming: open
        .filter((t) => t.due_at)
        .sort((a, b) => String(a.due_at).localeCompare(String(b.due_at)))
        .slice(0, 5)
        .map((t) => ({ id: t.id, title: t.title, dueAt: t.due_at })),
    };
  });
  const openTasks = snap.tasks.filter((t) => t.status === "pending");
  return {
    members: members.sort((a, b) => b.openTasks - a.openTasks),
    summary: {
      members: members.length,
      openTasks: openTasks.length,
      lateTasks: openTasks.filter((t) => t.due_at && t.due_at < nowIso).length,
      activeProjects: snap.projects.filter((p) => !p.archived_at && !p.completed_at).length,
    },
  };
}

export async function buildSos(supabase: any, orgId: string, input: Input) {
  const snap = await snapshotOf(supabase, orgId, input);
  const nowIso = new Date().toISOString();
  const alerts: { level: "high" | "medium"; group: string; title: string; detail: string; amount?: number; to?: string }[] = [];

  for (const e of snap.entries.filter((x) => x.overdue)) {
    const client = snap.clients.find((c) => c.id === e.client_id);
    alerts.push({
      level: "high",
      group: "Financeiro crítico",
      title: client?.name ?? e.description,
      detail: `Pagamento atrasado há ${daysBetween(e.due_date)} dias`,
      amount: e.amount,
      to: "/financeiro/inadimplencia",
    });
  }
  for (const r of riskBoard(snap).filter((x) => x.level === "high")) {
    alerts.push({ level: "high", group: "Clientes em risco", title: r.name, detail: r.reasons.map((x) => x.label).join(" · "), amount: r.mrr, to: "/receita-em-risco" });
  }
  for (const p of snap.projects.filter((x) => !x.archived_at && !x.completed_at && x.due_on && x.due_on < snap.today)) {
    alerts.push({ level: "medium", group: "Projetos críticos", title: p.name, detail: `Prazo vencido em ${p.due_on}`, to: "/projetos" });
  }
  const lateTasks = snap.tasks.filter((t) => t.status === "pending" && t.due_at && t.due_at < nowIso);
  if (lateTasks.length) alerts.push({ level: "medium", group: "Operação atrasada", title: `${lateTasks.length} tarefas vencidas`, detail: "Tarefas com prazo expirado", to: "/tarefas" });
  const orphan = snap.tasks.filter((t) => t.status === "pending" && !t.assigned_to);
  if (orphan.length) alerts.push({ level: "medium", group: "Sem responsável", title: `${orphan.length} tarefas sem responsável`, detail: "Defina um responsável", to: "/tarefas" });

  return {
    alerts,
    summary: {
      high: alerts.filter((a) => a.level === "high").length,
      overdueAmount: snap.entries.filter((e) => e.overdue).reduce((s, e) => s + e.amount, 0),
      lateProjects: snap.projects.filter((p) => !p.archived_at && !p.completed_at && p.due_on && p.due_on < snap.today).length,
      lateTasks: lateTasks.length,
      dueToday: snap.entries.filter((e) => e.type === "income" && e.status === "pending" && e.due_date === snap.today).length,
    },
  };
}

export async function buildFinanceModule(supabase: any, orgId: string, module: string, input: Input) {
  const snap = await snapshotOf(supabase, orgId, input);
  const { range } = snap;
  const totals = financeTotals(snap, range.from, range.to);
  const previous = financeTotals(snap, range.prevFrom, range.prevTo);
  const scoped = snap.entries.filter((e) => inRange(e.competence_date, range.from, range.to));
  const decorate = (rows: any[]) =>
    rows.map((e) => ({
      ...e,
      clientName: snap.clients.find((c) => c.id === e.client_id)?.name ?? null,
      categoryName: snap.categories.find((c) => c.id === e.category_id)?.name ?? null,
      ownerName: snap.profiles.find((p) => p.id === (e.owner_id ?? e.created_by))?.full_name ?? null,
      daysLate: e.overdue ? daysBetween(e.due_date) : 0,
    }));

  const base = {
    range,
    totals,
    previous,
    series: monthlySeries(snap),
  };

  if (module === "a-receber" || module === "inadimplencia") {
    const receivables = decorate(scoped.filter((e) => e.type === "income" && e.status !== "cancelled"));
    const overdue = receivables.filter((e) => e.overdue);
    return {
      ...base,
      rows: module === "inadimplencia" ? overdue : receivables,
      delinquency: {
        amount: overdue.reduce((s, e) => s + e.amount, 0),
        clients: new Set(overdue.map((e) => e.client_id).filter(Boolean)).size,
        avgDays: overdue.length ? Math.round(overdue.reduce((s, e) => s + e.daysLate, 0) / overdue.length) : 0,
        maxDays: overdue.length ? Math.max(...overdue.map((e) => e.daysLate)) : 0,
      },
    };
  }

  if (module === "despesas") {
    const expenses = decorate(scoped.filter((e) => e.type === "expense" && e.status !== "cancelled"));
    const byCategory = new Map<string, number>();
    for (const e of expenses) byCategory.set(e.categoryName ?? "Sem categoria", (byCategory.get(e.categoryName ?? "Sem categoria") ?? 0) + e.amount);
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    return {
      ...base,
      rows: expenses,
      recurring: expenses.filter((e) => e.is_recurring).reduce((s, e) => s + e.amount, 0),
      byCategory: [...byCategory.entries()].map(([name, value]) => ({ name, value, share: total ? (value / total) * 100 : 0 })).sort((a, b) => b.value - a.value),
    };
  }

  if (module === "fluxo-de-caixa") {
    const flow = range.months.map((m) => {
      const end = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
      const monthRows = snap.entries.filter((e) => inRange(e.competence_date, m, end) && e.status !== "cancelled");
      const inflow = monthRows.filter((e) => e.type === "income" && e.status === "paid").reduce((s, e) => s + e.amount, 0);
      const outflow = monthRows.filter((e) => e.type === "expense" && e.status === "paid").reduce((s, e) => s + e.amount, 0);
      const plannedIn = monthRows.filter((e) => e.type === "income" && e.status === "pending").reduce((s, e) => s + e.amount, 0);
      const plannedOut = monthRows.filter((e) => e.type === "expense" && e.status === "pending").reduce((s, e) => s + e.amount, 0);
      return { month: m, inflow, outflow, plannedIn, plannedOut, realized: inflow - outflow, projected: inflow + plannedIn - outflow - plannedOut };
    });
    const balance = flow.reduce((s, f) => s + f.realized, 0);
    const projected = flow.reduce((s, f) => s + f.projected, 0);
    return { ...base, flow, balance, projected };
  }

  if (module === "clientes") {
    const rows = snap.clients
      .filter((c) => !c.archived_at)
      .map((c) => {
        const entries = scoped.filter((e) => e.client_id === c.id && e.status !== "cancelled");
        const revenue = entries.filter((e) => e.type === "income" && e.status === "paid").reduce((s, e) => s + e.amount, 0);
        const receivable = entries.filter((e) => e.type === "income" && e.status === "pending").reduce((s, e) => s + e.amount, 0);
        const overdue = entries.filter((e) => e.overdue).reduce((s, e) => s + e.amount, 0);
        const directCosts = entries.filter((e) => e.type === "expense" && e.status === "paid").reduce((s, e) => s + e.amount, 0);
        const mrr = snap.services
          .filter((s) => s.client_id === c.id && isRecurringService(s) && s.status === "ativo" && !s.ended_at)
          .reduce((sum, s) => sum + Number(s.value ?? 0), 0);
        return {
          id: c.id,
          name: c.name,
          company: c.company,
          status: c.status,
          revenue,
          mrr,
          receivable,
          overdue,
          directCosts,
          hasDirectCosts: directCosts > 0,
          result: directCosts > 0 ? revenue - directCosts : null,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
    return { ...base, rows };
  }

  if (module === "churn") {
    const churned = snap.clients.filter((c) => inRange(c.ended_at, range.from, range.to) && c.end_type !== "concluido");
    const rows = churned.map((c) => {
      const services = snap.services.filter((s) => s.client_id === c.id);
      const mrr = services.filter(isRecurringService).reduce((sum, s) => sum + Number(s.value ?? 0), 0);
      return {
        id: c.id,
        name: c.name,
        service: services.map((s) => s.name).join(", ") || "—",
        mrr,
        startedAt: c.started_at,
        endedAt: c.ended_at,
        lifetimeDays: c.started_at && c.ended_at ? daysBetween(c.started_at, c.ended_at) : null,
        reason: c.churn_reason ?? "Não informado",
      };
    });
    const activeCount = activeClients(snap).length;
    return {
      ...base,
      rows,
      kpis: {
        clients: rows.length,
        rate: activeCount + rows.length ? (rows.length / (activeCount + rows.length)) * 100 : 0,
        lostMrr: rows.reduce((s, r) => s + r.mrr, 0),
        avgTicket: rows.length ? rows.reduce((s, r) => s + r.mrr, 0) / rows.length : 0,
        avgLifetimeDays: rows.filter((r) => r.lifetimeDays !== null).length
          ? Math.round(rows.reduce((s, r) => s + (r.lifetimeDays ?? 0), 0) / rows.filter((r) => r.lifetimeDays !== null).length)
          : 0,
      },
      completed: snap.clients.filter((c) => inRange(c.ended_at, range.from, range.to) && c.end_type === "concluido").length,
    };
  }

  if (module === "timeline") {
    const events = decorate(scoped)
      .map((e) => ({
        id: e.id,
        at: e.paid_at ?? e.due_date ?? e.competence_date,
        kind: e.status === "paid" ? (e.type === "income" ? "payment" : "expense") : e.overdue ? "overdue" : "scheduled",
        title:
          e.status === "paid"
            ? e.type === "income"
              ? "Pagamento recebido"
              : "Despesa registrada"
            : e.overdue
              ? "Cobrança venceu"
              : "Lançamento previsto",
        description: e.clientName ? `${e.clientName} — ${e.description}` : e.description,
        amount: e.amount,
        type: e.type,
      }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return { ...base, events };
  }

  if (module === "aprovacoes") {
    return { ...base, rows: decorate(snap.entries.filter((e) => e.status === "awaiting_approval")) };
  }

  if (module === "lancamentos") {
    return { ...base, rows: decorate(scoped).sort((a, b) => String(b.competence_date).localeCompare(String(a.competence_date))) };
  }

  // overview
  const mrr = mrrOf(snap);
  const dueSoon = snap.entries.filter(
    (e) => e.type === "income" && e.status === "pending" && e.due_date && e.due_date >= snap.today && daysBetween(snap.today, e.due_date) <= 7,
  );
  return {
    ...base,
    mrr: mrr.value,
    hasClassification: mrr.hasClassification,
    dueSoon: dueSoon.reduce((s, e) => s + e.amount, 0),
    dueSoonCount: dueSoon.length,
    recurringExpenses: scoped.filter((e) => e.type === "expense" && e.is_recurring).reduce((s, e) => s + e.amount, 0),
    awaitingApproval: snap.entries.filter((e) => e.status === "awaiting_approval").length,
    hasFinanceData: snap.entries.length > 0,
  };
}
