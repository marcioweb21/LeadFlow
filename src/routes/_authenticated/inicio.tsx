import { useEffect, useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Clock,
  Clock3,
  ClockAlert,
  GitBranch,
  MessageSquare,
  Plus,
  TriangleAlert,
  UserRound,
  UsersRound,
} from "lucide-react";
import { activityIcon } from "@/lib/activity-icons";
import { AppShell, workspaceQuery } from "@/components/app-shell";
import { AccessGuard } from "@/components/access-guard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { getHomeOverview } from "@/lib/home.functions";
import { formatCurrency, relativeTime } from "@/components/ui-bits";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inicio")({
  head: () => ({
    meta: [
      { title: "Início — Lead Flow" },
      { name: "description", content: "Centro de comando da operação: leads do dia, pendências, agenda, pipeline e atividades recentes." },
      { property: "og:title", content: "Início — Lead Flow" },
      { property: "og:description", content: "Centro de comando da operação comercial no Lead Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AccessGuard module="commercial">
      <HomePage />
    </AccessGuard>
  ),
});

function greeting(date: Date): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

function hourLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function HomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fetchHome = useServerFn(getHomeOverview);
  const workspace = useQuery(workspaceQuery);

  const home = useQuery({
    queryKey: ["home-overview"],
    queryFn: () => fetchHome(),
    staleTime: 30_000,
  });

  // Tempo real: qualquer mudança nas tabelas operacionais recarrega o resumo.
  useEffect(() => {
    const channel = supabase
      .channel("home-overview")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () =>
        queryClient.invalidateQueries({ queryKey: ["home-overview"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () =>
        queryClient.invalidateQueries({ queryKey: ["home-overview"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () =>
        queryClient.invalidateQueries({ queryKey: ["home-overview"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "activities" }, () =>
        queryClient.invalidateQueries({ queryKey: ["home-overview"] }),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const firstName = useMemo(() => {
    const full = workspace.data?.profile?.full_name || workspace.data?.profile?.email || "";
    return String(full).split(" ")[0] || "por aqui";
  }, [workspace.data]);

  const roles = home.data?.access.roles ?? [];
  const isSdr = roles.includes("sdr");
  const isCloser = roles.includes("closer");

  const cards = home.data?.cards;
  const baseCards = cards
    ? [
        { key: "leads", icon: UsersRound, label: "Novos leads", value: String(cards.newLeads), hint: cards.newLeadsDelta === null ? "hoje" : `${cards.newLeadsDelta >= 0 ? "+" : ""}${cards.newLeadsDelta}% vs ontem`, to: "/leads" },
        { key: "conversas", icon: MessageSquare, label: "Conversas abertas", value: String(cards.openConversations), hint: "aguardando atendimento", to: "/conversas" },
        { key: "reunioes", icon: CalendarCheck, label: "Reuniões hoje", value: String(cards.meetingsToday), hint: "na sua agenda", to: "/agenda" },
        { key: "negocios", icon: BriefcaseBusiness, label: "Negócios em andamento", value: String(cards.openDeals), hint: "oportunidades abertas", to: "/pipeline" },
        { key: "vendas", icon: BadgeDollarSign, label: "Vendas do mês", value: formatCurrency(cards.salesMonth), hint: `${cards.wonCount} negócios ganhos`, to: "/pipeline" },
      ]
    : [];

  // Personalização por perfil: apenas a ordem muda, nunca o que a permissão libera.
  const order = isSdr
    ? ["leads", "conversas", "reunioes", "negocios", "vendas"]
    : isCloser
      ? ["reunioes", "negocios", "vendas", "leads", "conversas"]
      : ["leads", "vendas", "negocios", "reunioes", "conversas"];
  const summaryCards = [...baseCards].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

  const attention = home.data?.attention;
  const attentionItems = attention
    ? [
        { key: "tarefas", icon: ClockAlert, count: attention.overdueTasks, label: (n: number) => `${n} ${n === 1 ? "tarefa atrasada" : "tarefas atrasadas"}`, to: "/tarefas", search: { quick: "overdue" }, tone: "text-rose-600" },
        { key: "tarefas-hoje", icon: Clock, count: attention.tasksToday, label: (n: number) => `${n} ${n === 1 ? "tarefa para hoje" : "tarefas para hoje"}`, to: "/tarefas", search: { quick: "today" }, tone: "text-amber-600" },
        { key: "sem-resposta", icon: UserRound, count: attention.awaitingLeads, label: (n: number) => `${n} ${n === 1 ? "lead aguardando retorno" : "leads aguardando retorno"}`, to: "/leads", search: {}, tone: "text-amber-600" },
        { key: "reunioes", icon: CalendarCheck, count: attention.upcomingMeetings, label: (n: number) => `${n} ${n === 1 ? "reunião nas próximas horas" : "reuniões nas próximas horas"}`, to: "/agenda", search: {}, tone: "text-sky-600" },
        { key: "parados", icon: Clock3, count: attention.staleDeals, label: (n: number) => `${n} ${n === 1 ? "oportunidade sem movimentação" : "oportunidades sem movimentação"}`, to: "/pipeline", search: {}, tone: "text-violet-600" },
      ].filter((i) => i.count > 0)
    : [];

  return (
    <AppShell
      title={`${greeting(new Date())}, ${firstName} 👋`}
      subtitle="Aqui está o resumo da sua operação hoje."
      actions={
        <div className="flex flex-wrap gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">
          <Button size="sm" onClick={() => navigate({ to: "/leads", search: { new: true } })}>
            <Plus className="mr-1.5 h-4 w-4" /> Novo lead
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate({ to: "/tarefas", search: { quick: "mine" } })}>
            <Plus className="mr-1.5 h-4 w-4" /> Nova tarefa
          </Button>
          <Button size="sm" variant="outline" onClick={() => navigate({ to: "/agenda" })}>
            <CalendarPlus className="mr-1.5 h-4 w-4" /> Agendamento
          </Button>
        </div>
      }
    >
      {home.isError ? (
        <div className="card-soft flex flex-col items-center gap-3 p-10 text-center">
          <p className="text-sm font-medium">Não foi possível carregar os dados da sua operação.</p>
          <Button variant="outline" size="sm" onClick={() => home.refetch()}>
            Tentar novamente
          </Button>
        </div>
      ) : home.isLoading || !home.data ? (
        <HomeSkeleton />
      ) : (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Cards de resumo */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {summaryCards.map((c) => (
              <Link
                key={c.key}
                to={c.to}
                className="card-soft group cursor-pointer p-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{c.label}</p>
                  <c.icon className="h-4 w-4 text-muted-foreground/70" />
                </div>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{c.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{c.hint}</p>
              </Link>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Precisa da sua atenção */}
            <section className="card-soft p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <TriangleAlert className="h-4 w-4 text-primary" /> Precisa da sua atenção
              </h2>
              {attentionItems.length === 0 ? (
                <div className="mt-6 flex flex-col items-center gap-1 py-6 text-center">
                  <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  <p className="text-sm font-medium">Tudo em dia</p>
                  <p className="text-xs text-muted-foreground">Nenhuma ação pendente no momento.</p>
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {attentionItems.map((item) => (
                    <li key={item.key}>
                      <Link
                        to={item.to}
                        search={item.search as never}
                        className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-primary"
                      >
                        <item.icon className={cn("h-4 w-4", item.tone)} />
                        <span className="flex-1">{item.label(item.count)}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Minhas próximas tarefas */}
            <section className="card-soft p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-primary" /> Minhas próximas tarefas
                </h2>
                <Link to="/tarefas" search={{ quick: "mine" } as never} className="text-xs text-muted-foreground hover:text-primary">
                  Ver todas
                </Link>
              </div>
              {(home.data?.myTasks ?? []).length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Nenhuma tarefa pendente para você.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {(home.data?.myTasks ?? []).map((task) => (
                    <li key={task.id}>
                      <Link to="/tarefas" search={{ task: task.id } as never} className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-primary">
                        <span className="flex-1 truncate">{task.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {task.dueAt ? new Date(task.dueAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "Sem data"}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Agenda de hoje */}
            <section className="card-soft p-5">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <CalendarDays className="h-4 w-4 text-primary" /> Hoje
                </h2>
                <Link to="/agenda" className="text-xs font-medium text-primary hover:underline">
                  Ver agenda completa →
                </Link>
              </div>
              {home.data.appointments.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Você não possui compromissos para hoje.</p>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {home.data.appointments.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-3">
                      <span className="w-12 shrink-0 text-sm font-semibold tabular-nums">{hourLabel(a.startsAt)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{a.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[a.leadName, a.ownerName].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] capitalize text-muted-foreground">
                        {a.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Pipeline comercial */}
          <section className="card-soft p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <GitBranch className="h-4 w-4 text-primary" /> Pipeline comercial
              </h2>
              <Link to="/pipeline" className="text-xs font-medium text-primary hover:underline">
                Ver pipeline →
              </Link>
            </div>
            {home.data.pipeline.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma etapa configurada ainda.</p>
            ) : (
              <div className="mt-4 flex items-stretch gap-2 overflow-x-auto pb-1">
                {home.data.pipeline.map((s, i) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <Link
                      to="/pipeline"
                      className="min-w-[140px] rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40"
                    >
                      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{s.name}</p>
                      <p className="mt-1 text-xl font-semibold tabular-nums">{s.count}</p>
                      {s.value > 0 && <p className="text-xs text-muted-foreground">{formatCurrency(s.value)}</p>}
                    </Link>
                    {i < home.data.pipeline.length - 1 && <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/50" />}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Atividade recente */}
          <section className="card-soft p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Activity className="h-4 w-4 text-primary" /> Atividade recente
              </h2>
              <Link to="/leads" className="text-xs font-medium text-primary hover:underline">
                Ver todas as atividades →
              </Link>
            </div>
            {home.data.activities.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {home.data.activities.map((a) => {
                  const ActivityIcon = activityIcon(a.type);
                  return (
                  <li key={a.id} className="flex items-start gap-3 py-3">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <ActivityIcon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{a.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[a.actorName, a.description].filter(Boolean).join(" · ") || a.type}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(a.createdAt)}</span>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-[104px] w-full rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-72 w-full rounded-xl" />
    </div>
  );
}
