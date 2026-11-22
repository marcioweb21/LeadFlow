import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Wallet,
} from "lucide-react";
import { fcDashboard } from "@/lib/flowclean.functions";
import { formatBRL } from "@/lib/flowclean/shared";
import { FcShell } from "@/components/flowclean/shell";
import { EmptyBox, ErrorBlock, FcStat, LoadingBlock } from "@/components/flowclean/ui";
import { ServiceCard } from "@/components/flowclean/service-card";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/flowclean/")({
  component: FcDashboardPage,
});

function FcDashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["fc", "dashboard"],
    queryFn: () => fcDashboard({ data: { tzOffset: new Date().getTimezoneOffset() } }),
    refetchInterval: 60_000,
  });

  return (
    <FcShell
      title="Dashboard"
      subtitle="Visão geral da operação"
      actions={
        <Button asChild size="sm">
          <Link to="/flowclean/servicos/novo">
            <Plus className="mr-1.5 h-4 w-4" /> Novo serviço
          </Link>
        </Button>
      }
    >
      {isLoading ? (
        <LoadingBlock />
      ) : error || !data ? (
        <ErrorBlock error={error} onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <FcStat icon={CalendarDays} label="Serviços hoje" value={data.counts.today} />
            <FcStat
              icon={ClipboardList}
              label="Não iniciados"
              value={data.counts.not_started}
              tone="sky"
            />
            <FcStat
              icon={PlayCircle}
              label="Em andamento"
              value={data.counts.in_progress}
              tone="amber"
            />
            <FcStat icon={AlertTriangle} label="Em atraso" value={data.counts.overdue} tone="red" />
            <FcStat
              icon={PauseCircle}
              label="Adiados"
              value={data.counts.postponed}
              tone="violet"
            />
            <FcStat
              icon={CheckCircle2}
              label="Finalizados no mês"
              value={data.counts.finished_month}
              tone="emerald"
            />
            <FcStat icon={Sparkles} label="Higienizadores ativos" value={data.counts.cleaners} />
            {data.revenue_month !== null && (
              <FcStat
                icon={Wallet}
                label="Faturado no mês (finalizados)"
                value={formatBRL(data.revenue_month)}
                tone="emerald"
              />
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <CalendarDays className="h-4 w-4 text-primary" /> Serviços de hoje
              </h2>
              {data.today.length === 0 ? (
                <EmptyBox
                  icon={CalendarDays}
                  title="Nenhum serviço para hoje"
                  action={
                    <Button asChild size="sm" variant="outline">
                      <Link to="/flowclean/servicos/novo">Agendar serviço</Link>
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {data.today.map((s) => (
                    <ServiceCard key={s.id} service={s} to="/flowclean/servicos/$serviceId" />
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-6">
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <AlertTriangle className="h-4 w-4 text-red-500" /> Em atraso
                </h2>
                {data.overdue.length === 0 ? (
                  <EmptyBox icon={CheckCircle2} title="Nenhum serviço em atraso" />
                ) : (
                  <div className="space-y-2.5">
                    {data.overdue.map((s) => (
                      <ServiceCard
                        key={s.id}
                        service={s}
                        to="/flowclean/servicos/$serviceId"
                        showDate
                      />
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <CalendarClock className="h-4 w-4 text-primary" /> Próximos atendimentos
                </h2>
                {data.upcoming.length === 0 ? (
                  <EmptyBox icon={CalendarClock} title="Nenhum atendimento futuro agendado" />
                ) : (
                  <div className="space-y-2.5">
                    {data.upcoming.map((s) => (
                      <ServiceCard
                        key={s.id}
                        service={s}
                        to="/flowclean/servicos/$serviceId"
                        showDate
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </FcShell>
  );
}
