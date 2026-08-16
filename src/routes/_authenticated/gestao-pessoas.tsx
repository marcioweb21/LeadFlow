import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/app-shell";
import { MetricCard, NoData, PeriodFilter, SectionCard, SectionError, SectionSkeleton } from "@/components/finance/bits";
import { BUSINESS_PERIODS } from "@/lib/finance/calc";
import { getPeopleManagement } from "@/lib/finance.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/gestao-pessoas")({
  head: () => ({
    meta: [
      { title: "Gestão de Pessoas — LeadFlow" },
      { name: "description", content: "Carga de trabalho, entregas e gargalos por membro do time da agência." },
      { property: "og:title", content: "Gestão de Pessoas — LeadFlow" },
      { property: "og:description", content: "Carga de trabalho e entregas por membro do time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PeoplePage,
});

const today = new Date().toISOString().slice(0, 10);

const LOAD_STYLE: Record<string, string> = {
  baixa: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderada: "bg-amber-50 text-amber-700 border-amber-200",
  alta: "bg-red-50 text-red-700 border-red-200",
};

function PeoplePage() {
  const [period, setPeriod] = useState("this_month");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });

  const fetchPeople = useServerFn(getPeopleManagement);
  const query = useQuery({
    queryKey: ["people-management", period, custom.from, custom.to],
    queryFn: () => fetchPeople({ data: { period, ...(period === "custom" ? custom : {}) } }),
    staleTime: 60_000,
  });
  const d = query.data;

  return (
    <AppShell
      title="Gestão de Pessoas"
      subtitle="Quem está sobrecarregado, quem tem capacidade e onde a operação está travando."
      actions={<PeriodFilter options={BUSINESS_PERIODS} value={period} onChange={setPeriod} custom={custom} onCustom={setCustom} />}
    >
      {query.isError ? <SectionError onRetry={() => query.refetch()} /> : null}

      {query.isLoading || !d ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SectionSkeleton key={i} height={110} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Pessoas no time" value={String(d.summary.members)} />
          <MetricCard label="Tarefas abertas" value={String(d.summary.openTasks)} to="/tarefas" />
          <MetricCard label="Tarefas atrasadas" value={String(d.summary.lateTasks)} tone={d.summary.lateTasks ? "danger" : "ok"} to="/tarefas" />
          <MetricCard label="Projetos ativos" value={String(d.summary.activeProjects)} to="/projetos" />
        </div>
      )}

      <SectionCard className="mt-4" title="Carga por pessoa" description="Carga considera tarefas abertas, atrasos e projetos sob responsabilidade.">
        {!d ? (
          <SectionSkeleton height={260} />
        ) : d.members.length === 0 ? (
          <NoData title="Nenhum membro cadastrado." description="Convide o time em Configurações → Time e papéis." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {d.members.map((m) => (
              <article key={m.id} className="rounded-xl border border-border p-4">
                <header className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{m.name}</p>
                    <p className="text-xs text-muted-foreground">{m.email}</p>
                  </div>
                  <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize", LOAD_STYLE[m.load] ?? LOAD_STYLE["baixa"])}>
                    carga {m.load}
                  </span>
                </header>
                <dl className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                  <Stat label="Clientes" value={m.clients} />
                  <Stat label="Projetos" value={m.projects} />
                  <Stat label="Abertas" value={m.openTasks} />
                  <Stat label="Atrasadas" value={m.lateTasks} danger={m.lateTasks > 0} />
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">{m.doneTasks} tarefas concluídas no período</p>
                {m.upcoming.length ? (
                  <ul className="mt-3 space-y-1 border-t border-border pt-2 text-xs text-muted-foreground">
                    {m.upcoming.map((t) => (
                      <li key={t.id} className="flex justify-between gap-2">
                        <span className="truncate">{t.title}</span>
                        <span className="shrink-0">{t.dueAt ? new Date(t.dueAt).toLocaleDateString("pt-BR") : "—"}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <Link to="/tarefas" className="mt-3 inline-block text-xs font-medium text-primary underline">
                  Ver tarefas
                </Link>
              </article>
            ))}
          </div>
        )}
      </SectionCard>
    </AppShell>
  );
}

function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/40 py-2">
      <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={cn("text-sm font-semibold", danger && "text-red-600")}>{value}</dd>
    </div>
  );
}
