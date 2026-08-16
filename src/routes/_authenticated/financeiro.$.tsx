import { useMemo, useState } from "react";
import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from "recharts";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MetricCard, NoData, PeriodFilter, SectionCard, SectionError, SectionSkeleton, ShareBars, StatusPill, brl, brlShort, pct } from "@/components/finance/bits";
import { EntryDialog, type EntryDraft } from "@/components/finance/entry-dialog";
import { BUSINESS_PERIODS, monthLabel } from "@/lib/finance/calc";
import { deleteFinanceEntry, getFinanceModule, saveFinanceGoal, setFinanceEntryStatus } from "@/lib/finance.functions";

const TITLES: Record<string, { title: string; subtitle: string }> = {
  overview: { title: "Overview financeiro", subtitle: "Resumo de caixa, recorrência e obrigações do período." },
  aprovacoes: { title: "Aprovações", subtitle: "Lançamentos aguardando aprovação da liderança." },
  lancamentos: { title: "Lançamentos", subtitle: "Todas as receitas e despesas registradas." },
  "a-receber": { title: "A Receber", subtitle: "Cobranças previstas e recebidas no período." },
  inadimplencia: { title: "Inadimplência", subtitle: "Cobranças vencidas e não pagas." },
  "fluxo-de-caixa": { title: "Fluxo de Caixa", subtitle: "Entradas, saídas e projeção mês a mês." },
  despesas: { title: "Despesas", subtitle: "Custos fixos e variáveis da agência." },
  clientes: { title: "Clientes (financeiro)", subtitle: "Receita, recorrência e inadimplência por cliente." },
  churn: { title: "Churn", subtitle: "Cancelamentos, MRR perdido e motivos." },
  timeline: { title: "Timeline", subtitle: "Histórico financeiro em ordem cronológica." },
};

export const Route = createFileRoute("/_authenticated/financeiro/$")({
  head: () => ({
    meta: [
      { title: "Financeiro — LeadFlow" },
      { name: "description", content: "Caixa, recorrência, inadimplência e churn da agência em um financeiro conectado à operação." },
      { property: "og:title", content: "Financeiro — LeadFlow" },
      { property: "og:description", content: "Caixa, recorrência, inadimplência e churn da agência." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FinanceiroPage,
});

const today = new Date().toISOString().slice(0, 10);

function FinanceiroPage() {
  const params = useParams({ from: "/_authenticated/financeiro/$" });
  const slug = (params._splat ?? "overview").split("/")[0] || "overview";
  const meta = TITLES[slug] ?? TITLES["overview"]!;

  const [period, setPeriod] = useState("this_month");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<EntryDraft | null>(null);

  const fetchModule = useServerFn(getFinanceModule);
  const query = useQuery({
    queryKey: ["finance-module", slug, period, custom.from, custom.to],
    queryFn: () => fetchModule({ data: { module: slug, period, ...(period === "custom" ? custom : {}) } }),
    staleTime: 30_000,
  });
  const d: any = query.data;

  const openNew = (type: "income" | "expense") => {
    setDraft({ type });
    setDialogOpen(true);
  };

  return (
    <AppShell
      title={meta.title}
      subtitle={meta.subtitle}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <PeriodFilter options={BUSINESS_PERIODS} value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />
          <Button size="sm" onClick={() => openNew(slug === "despesas" ? "expense" : "income")}>
            <Plus className="mr-1.5 h-4 w-4" /> Novo lançamento
          </Button>
        </div>
      }
    >
      {query.isError ? <SectionError onRetry={() => query.refetch()} /> : null}
      {query.isLoading || !d ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SectionSkeleton key={i} height={110} />
            ))}
          </div>
          <SectionSkeleton height={280} />
        </div>
      ) : (
        <ModuleContent slug={slug} data={d} onEdit={(e) => { setDraft(e); setDialogOpen(true); }} />
      )}

      <EntryDialog open={dialogOpen} onOpenChange={setDialogOpen} draft={draft} defaultType={slug === "despesas" ? "expense" : "income"} />
    </AppShell>
  );
}

function ModuleContent({ slug, data, onEdit }: { slug: string; data: any; onEdit: (draft: EntryDraft) => void }) {
  if (slug === "fluxo-de-caixa") return <CashFlow data={data} />;
  if (slug === "clientes") return <ClientsFinance data={data} />;
  if (slug === "churn") return <Churn data={data} />;
  if (slug === "timeline") return <Timeline data={data} />;
  if (slug === "despesas") return <Expenses data={data} onEdit={onEdit} />;
  if (slug === "overview") return <Overview data={data} />;
  return <EntriesModule slug={slug} data={data} onEdit={onEdit} />;
}

/* ------------------------------- Overview ------------------------------- */

function Overview({ data }: { data: any }) {
  const queryClient = useQueryClient();
  const saveGoal = useServerFn(saveFinanceGoal);
  const month = `${new Date().toISOString().slice(0, 7)}-01`;
  const [revenueGoal, setRevenueGoal] = useState("");
  const [mrrGoal, setMrrGoal] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      saveGoal({ data: { month, revenueGoal: revenueGoal ? Number(revenueGoal) : null, mrrGoal: mrrGoal ? Number(mrrGoal) : null } }),
    onSuccess: () => {
      toast.success("Metas atualizadas");
      queryClient.invalidateQueries({ queryKey: ["business-overview"] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao salvar metas"),
  });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Receita recebida" value={brlShort(data.totals.revenue)} fullValue={brl(data.totals.revenue)} hint="Receitas pagas no período." />
        <MetricCard label="Despesas pagas" value={brlShort(data.totals.expenses)} fullValue={brl(data.totals.expenses)} />
        <MetricCard label="Resultado" value={brlShort(data.totals.result)} fullValue={brl(data.totals.result)} tone={data.totals.result < 0 ? "danger" : "ok"} />
        <MetricCard label="MRR" value={data.hasClassification ? brlShort(data.mrr) : "—"} fullValue={brl(data.mrr)} hint="Mensalidades ativas de clientes ativos." />
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="A receber" value={brl(data.totals.receivable)} to="/financeiro/a-receber" />
        <MetricCard label="Inadimplente" value={brl(data.totals.overdue)} tone={data.totals.overdue ? "danger" : "ok"} to="/financeiro/inadimplencia" />
        <MetricCard label="Vence em 7 dias" value={brl(data.dueSoon)} lines={<span>{data.dueSoonCount} cobranças</span>} />
        <MetricCard label="Aguardando aprovação" value={String(data.awaitingApproval)} to="/financeiro/aprovacoes" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SectionCard className="lg:col-span-2" title="Receita x despesa" description="Mês a mês, por competência.">
          {!data.hasFinanceData ? (
            <NoData title="Nenhum lançamento registrado ainda." description="Cadastre receitas e despesas para ver o caixa da agência." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data.series.map((s: any) => ({ ...s, label: monthLabel(s.month) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickFormatter={(v) => brlShort(Number(v))} tickLine={false} axisLine={false} fontSize={11} width={70} />
                <RTooltip formatter={(v: any, n: any) => [brl(Number(v)), n === "revenue" ? "Receita" : "Despesas"]} />
                <Bar dataKey="revenue" name="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </SectionCard>

        <SectionCard title="Metas do mês" description="Usadas na Visão do Negócio.">
          <div className="space-y-3">
            <div>
              <Label htmlFor="goal-revenue">Meta de receita (R$)</Label>
              <Input id="goal-revenue" type="number" min="0" value={revenueGoal} onChange={(e) => setRevenueGoal(e.target.value)} placeholder="50000" />
            </div>
            <div>
              <Label htmlFor="goal-mrr">Meta de MRR (R$)</Label>
              <Input id="goal-mrr" type="number" min="0" value={mrrGoal} onChange={(e) => setMrrGoal(e.target.value)} placeholder="30000" />
            </div>
            <Button className="w-full" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? "Salvando..." : "Salvar metas"}
            </Button>
          </div>
        </SectionCard>
      </div>
    </>
  );
}

/* --------------------------- Lançamentos/tabelas --------------------------- */

function EntriesModule({ slug, data, onEdit }: { slug: string; data: any; onEdit: (d: EntryDraft) => void }) {
  const rows: any[] = data.rows ?? [];
  return (
    <>
      {slug === "inadimplencia" && data.delinquency ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total vencido" value={brl(data.delinquency.amount)} tone="danger" />
          <MetricCard label="Clientes inadimplentes" value={String(data.delinquency.clients)} />
          <MetricCard label="Atraso médio" value={`${data.delinquency.avgDays} dias`} />
          <MetricCard label="Maior atraso" value={`${data.delinquency.maxDays} dias`} tone="warn" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Receita recebida" value={brl(data.totals.revenue)} />
          <MetricCard label="A receber" value={brl(data.totals.receivable)} />
          <MetricCard label="Vencido" value={brl(data.totals.overdue)} tone={data.totals.overdue ? "danger" : "ok"} />
          <MetricCard label="Resultado" value={brl(data.totals.result)} />
        </div>
      )}

      <SectionCard className="mt-4" title="Lançamentos" description={`${rows.length} registros no período.`}>
        <EntriesTable rows={rows} onEdit={onEdit} />
      </SectionCard>
    </>
  );
}

function Expenses({ data, onEdit }: { data: any; onEdit: (d: EntryDraft) => void }) {
  const rows: any[] = data.rows ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total de despesas" value={brl(total)} />
        <MetricCard label="Despesas fixas" value={brl(data.recurring)} hint="Lançamentos marcados como recorrentes." />
        <MetricCard label="Despesas variáveis" value={brl(total - data.recurring)} />
        <MetricCard label="Resultado do período" value={brl(data.totals.result)} tone={data.totals.result < 0 ? "danger" : "ok"} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <SectionCard title="Por categoria" description="Onde o dinheiro está saindo.">
          <ShareBars rows={data.byCategory ?? []} />
        </SectionCard>
        <SectionCard className="lg:col-span-2" title="Despesas do período">
          <EntriesTable rows={rows} onEdit={onEdit} />
        </SectionCard>
      </div>
    </>
  );
}

function EntriesTable({ rows, onEdit }: { rows: any[]; onEdit: (d: EntryDraft) => void }) {
  const queryClient = useQueryClient();
  const setStatus = useServerFn(setFinanceEntryStatus);
  const remove = useServerFn(deleteFinanceEntry);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["finance-module"] });
    queryClient.invalidateQueries({ queryKey: ["business-overview"] });
  };
  const statusMutation = useMutation({
    mutationFn: (v: { id: string; status: any }) => setStatus({ data: v }),
    onSuccess: () => { toast.success("Status atualizado"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao atualizar"),
  });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => { toast.success("Lançamento removido"); invalidate(); },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao remover"),
  });

  if (!rows.length) return <NoData title="Nenhum lançamento no período." description="Use o botão Novo lançamento para registrar receitas e despesas." />;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="pb-2 font-medium">Descrição</th>
            <th className="pb-2 font-medium">Cliente</th>
            <th className="pb-2 font-medium">Categoria</th>
            <th className="pb-2 font-medium">Vencimento</th>
            <th className="pb-2 font-medium">Valor</th>
            <th className="pb-2 font-medium">Status</th>
            <th className="pb-2 font-medium text-right">Ações</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-border/60 last:border-0">
              <td className="py-2.5">
                <p className="font-medium">{r.description}</p>
                <p className="text-xs text-muted-foreground">
                  {r.type === "income" ? "Receita" : "Despesa"}
                  {r.is_recurring ? " · recorrente" : ""}
                </p>
              </td>
              <td className="py-2.5 text-xs text-muted-foreground">{r.clientName ?? "—"}</td>
              <td className="py-2.5 text-xs text-muted-foreground">{r.categoryName ?? "—"}</td>
              <td className="py-2.5 text-xs">
                {r.due_date ? new Date(`${r.due_date}T00:00:00`).toLocaleDateString("pt-BR") : "—"}
                {r.daysLate ? <span className="ml-1 text-red-600">({r.daysLate}d)</span> : null}
              </td>
              <td className={`py-2.5 font-medium ${r.type === "expense" ? "text-red-600" : ""}`}>{brl(r.amount)}</td>
              <td className="py-2.5">
                <StatusPill status={r.status} overdue={r.overdue} />
              </td>
              <td className="py-2.5">
                <div className="flex items-center justify-end gap-1.5">
                  {r.status !== "paid" ? (
                    <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ id: r.id, status: "paid" })}>
                      Marcar pago
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onEdit({
                        id: r.id,
                        type: r.type,
                        description: r.description,
                        amount: Number(r.amount),
                        clientId: r.client_id,
                        categoryId: r.category_id,
                        competenceDate: r.competence_date,
                        dueDate: r.due_date,
                        status: r.status,
                        isRecurring: r.is_recurring,
                        recurrence: r.recurrence,
                        notes: r.notes,
                      })
                    }
                  >
                    Editar
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Excluir" onClick={() => deleteMutation.mutate(r.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------ Fluxo de caixa ------------------------------ */

function CashFlow({ data }: { data: any }) {
  const flow = useMemo(() => (data.flow ?? []).map((f: any) => ({ ...f, label: monthLabel(f.month) })), [data.flow]);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Saldo realizado" value={brl(data.balance)} tone={data.balance < 0 ? "danger" : "ok"} hint="Entradas pagas menos saídas pagas no intervalo." />
        <MetricCard label="Saldo projetado" value={brl(data.projected)} hint="Inclui lançamentos previstos ainda não pagos." />
        <MetricCard label="Entradas do período" value={brl(data.totals.revenue)} />
        <MetricCard label="Saídas do período" value={brl(data.totals.expenses)} />
      </div>
      <SectionCard className="mt-4" title="Evolução do caixa" description="Realizado x projetado por mês.">
        {flow.length === 0 ? (
          <NoData title="Sem movimentações no período." />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={flow}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis tickFormatter={(v) => brlShort(Number(v))} tickLine={false} axisLine={false} fontSize={11} width={70} />
              <RTooltip formatter={(v: any, n: any) => [brl(Number(v)), n === "realized" ? "Realizado" : "Projetado"]} />
              <Line type="monotone" dataKey="realized" name="realized" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="projected" name="projected" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </SectionCard>
      <SectionCard className="mt-4" title="Detalhe mensal">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-medium">Mês</th>
                <th className="pb-2 font-medium">Entradas</th>
                <th className="pb-2 font-medium">Saídas</th>
                <th className="pb-2 font-medium">Previsto a receber</th>
                <th className="pb-2 font-medium">Previsto a pagar</th>
                <th className="pb-2 font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {flow.map((f: any) => (
                <tr key={f.month} className="border-b border-border/60 last:border-0">
                  <td className="py-2.5">{f.label}</td>
                  <td className="py-2.5 text-emerald-600">{brl(f.inflow)}</td>
                  <td className="py-2.5 text-red-600">{brl(f.outflow)}</td>
                  <td className="py-2.5 text-muted-foreground">{brl(f.plannedIn)}</td>
                  <td className="py-2.5 text-muted-foreground">{brl(f.plannedOut)}</td>
                  <td className="py-2.5 font-medium">{brl(f.realized)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </>
  );
}

/* ------------------------------ Clientes ------------------------------ */

function ClientsFinance({ data }: { data: any }) {
  const rows: any[] = data.rows ?? [];
  return (
    <SectionCard title="Financeiro por cliente" description="Receita, recorrência e pendências no período.">
      {rows.length === 0 ? (
        <NoData title="Nenhum cliente ativo com movimentação." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="pb-2 font-medium">Cliente</th>
                <th className="pb-2 font-medium">MRR</th>
                <th className="pb-2 font-medium">Receita</th>
                <th className="pb-2 font-medium">A receber</th>
                <th className="pb-2 font-medium">Vencido</th>
                <th className="pb-2 font-medium">Resultado</th>
                <th className="pb-2 font-medium">Ficha</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border/60 last:border-0">
                  <td className="py-2.5">
                    <p className="font-medium">{r.name}</p>
                    {r.company ? <p className="text-xs text-muted-foreground">{r.company}</p> : null}
                  </td>
                  <td className="py-2.5">{brl(r.mrr)}</td>
                  <td className="py-2.5">{brl(r.revenue)}</td>
                  <td className="py-2.5 text-muted-foreground">{brl(r.receivable)}</td>
                  <td className="py-2.5">{r.overdue ? <span className="text-red-600">{brl(r.overdue)}</span> : "—"}</td>
                  <td className="py-2.5">
                    {r.hasDirectCosts ? (
                      brl(r.result)
                    ) : (
                      <span className="text-xs text-muted-foreground">Sem custos vinculados</span>
                    )}
                  </td>
                  <td className="py-2.5">
                    <Link to="/clientes/$clientId" params={{ clientId: r.id }} className="text-xs font-medium text-primary underline">
                      Abrir
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

/* --------------------------------- Churn --------------------------------- */

function Churn({ data }: { data: any }) {
  const rows: any[] = data.rows ?? [];
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Clientes cancelados" value={String(data.kpis.clients)} tone={data.kpis.clients ? "danger" : "ok"} />
        <MetricCard label="Taxa de churn" value={pct(data.kpis.rate)} hint="Cancelamentos sobre a base do período. Contratos concluídos não entram." />
        <MetricCard label="MRR perdido" value={brl(data.kpis.lostMrr)} tone={data.kpis.lostMrr ? "danger" : "ok"} />
        <MetricCard label="Ticket médio perdido" value={brl(data.kpis.avgTicket)} />
        <MetricCard label="Tempo médio de casa" value={`${data.kpis.avgLifetimeDays} dias`} lines={<span>{data.completed} contratos concluídos</span>} />
      </div>
      <SectionCard className="mt-4" title="Cancelamentos do período">
        {rows.length === 0 ? (
          <NoData title="Nenhum cancelamento no período." description="Bom sinal: a carteira se manteve." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2 font-medium">Cliente</th>
                  <th className="pb-2 font-medium">Serviço</th>
                  <th className="pb-2 font-medium">MRR perdido</th>
                  <th className="pb-2 font-medium">Entrada</th>
                  <th className="pb-2 font-medium">Saída</th>
                  <th className="pb-2 font-medium">Tempo</th>
                  <th className="pb-2 font-medium">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/60 last:border-0">
                    <td className="py-2.5 font-medium">{r.name}</td>
                    <td className="py-2.5 text-xs text-muted-foreground">{r.service}</td>
                    <td className="py-2.5 text-red-600">{brl(r.mrr)}</td>
                    <td className="py-2.5 text-xs">{r.startedAt ? new Date(r.startedAt).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className="py-2.5 text-xs">{r.endedAt ? new Date(r.endedAt).toLocaleDateString("pt-BR") : "—"}</td>
                    <td className="py-2.5 text-xs">{r.lifetimeDays !== null ? `${r.lifetimeDays} dias` : "—"}</td>
                    <td className="py-2.5 text-xs text-muted-foreground">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </>
  );
}

/* -------------------------------- Timeline -------------------------------- */

function Timeline({ data }: { data: any }) {
  const events: any[] = data.events ?? [];
  return (
    <SectionCard title="Histórico financeiro" description="Eventos em ordem cronológica.">
      {events.length === 0 ? (
        <NoData title="Sem eventos no período." />
      ) : (
        <ol className="space-y-3">
          {events.map((e) => (
            <li key={e.id} className="flex items-start gap-3 border-l-2 border-border pl-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{e.title}</p>
                <p className="truncate text-xs text-muted-foreground">{e.description}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-sm font-semibold ${e.type === "expense" ? "text-red-600" : "text-emerald-600"}`}>{brl(e.amount)}</p>
                <p className="text-xs text-muted-foreground">{e.at ? new Date(`${String(e.at).slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR") : "—"}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </SectionCard>
  );
}
